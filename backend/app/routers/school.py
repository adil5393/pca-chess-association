"""Everything a school can do: see/edit its profile and manage its own students.
Every query is scoped to the logged-in school; ids from the URL are never trusted alone."""
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .. import models, photos, portal_settings, schemas
from ..config import settings
from ..database import get_db
from ..security import require_approved_school, require_school

router = APIRouter(prefix="/api/school", tags=["school"])

# After approval the school can still update its contact details, but not its identity.
_LOCKED_AFTER_APPROVAL = {"name", "board", "affiliation_no", "block"}


@router.get("/profile", response_model=schemas.SchoolOut)
def get_profile(school: models.School = Depends(require_school)):
    return school


@router.put("/profile", response_model=schemas.SchoolOut)
def update_profile(
    payload: schemas.SchoolFields,
    school: models.School = Depends(require_school),
    db: Session = Depends(get_db),
):
    data = payload.model_dump()
    if school.status == models.STATUS_APPROVED:
        changed = {k for k in _LOCKED_AFTER_APPROVAL if data[k] != getattr(school, k)}
        if changed:
            raise HTTPException(400, "School name, board, affiliation number and tehsil can only be changed by the association")
    for k, v in data.items():
        setattr(school, k, v)
    # A rejected school that fixes its details goes back into the queue.
    if school.status == models.STATUS_REJECTED:
        school.status = models.STATUS_PENDING
        school.rejection_reason = None
    db.commit()
    return school


@router.get("/students", response_model=list[schemas.StudentOut])
def list_students(school: models.School = Depends(require_school)):
    return school.students


def _own_student(db: Session, school: models.School, student_id: int) -> models.Student:
    student = db.scalar(
        select(models.Student).where(models.Student.id == student_id, models.Student.school_id == school.id)
    )
    if not student:
        raise HTTPException(404, "Student not found")
    return student


@router.get("/students/{student_id}", response_model=schemas.StudentOut)
def get_student(student_id: int, school: models.School = Depends(require_school), db: Session = Depends(get_db)):
    return _own_student(db, school, student_id)


def _create_students(db: Session, school: models.School, players: list[schemas.StudentFields], consent: bool):
    """Adds players all-or-nothing, within the school's player cap."""
    if not consent:
        raise HTTPException(400, "Please confirm the date of birth and guardian consent")
    # Lock the school row so two tabs adding at once can't both slip under the cap.
    db.execute(select(models.School.id).where(models.School.id == school.id).with_for_update())
    have = db.scalar(select(func.count(models.Student.id)).where(models.Student.school_id == school.id)) or 0
    cap = portal_settings.max_players(db)
    if have + len(players) > cap:
        left = max(cap - have, 0)
        raise HTTPException(
            400,
            f"Each school can register up to {cap} players. You have {have}, so you can add "
            + (f"{left} more." if left else "no more.")
            + " Contact the association if you need more places.",
        )
    now = datetime.now(timezone.utc)
    students = [models.Student(school_id=school.id, consent_at=now, **p.model_dump()) for p in players]
    db.add_all(students)
    db.flush()
    for s in students:
        s.reg_no = f"PCA-{settings.season_year % 100:02d}-{s.id:05d}"
    db.commit()
    return students


@router.post("/students", response_model=schemas.StudentOut, status_code=201)
def add_student(
    payload: schemas.StudentIn,
    school: models.School = Depends(require_approved_school),
    db: Session = Depends(get_db),
):
    fields = schemas.StudentFields(**payload.model_dump(exclude={"consent"}))
    return _create_students(db, school, [fields], payload.consent)[0]


@router.post("/students/bulk", response_model=list[schemas.StudentOut], status_code=201)
def add_students(
    payload: schemas.StudentBulkIn,
    school: models.School = Depends(require_approved_school),
    db: Session = Depends(get_db),
):
    return _create_students(db, school, payload.players, payload.consent)


@router.put("/students/{student_id}", response_model=schemas.StudentOut)
def update_student(
    student_id: int,
    payload: schemas.StudentIn,
    school: models.School = Depends(require_approved_school),
    db: Session = Depends(get_db),
):
    student = _own_student(db, school, student_id)
    for k, v in payload.model_dump(exclude={"consent"}).items():
        setattr(student, k, v)
    if payload.consent and not student.consent_at:
        student.consent_at = datetime.now(timezone.utc)
    db.commit()
    return student


@router.delete("/students/{student_id}", status_code=204)
def delete_student(
    student_id: int,
    school: models.School = Depends(require_approved_school),
    db: Session = Depends(get_db),
):
    student = _own_student(db, school, student_id)
    old = student.photo_filename
    db.delete(student)
    db.commit()
    photos.delete(old)


@router.put("/students/{student_id}/photo", response_model=schemas.StudentOut)
async def upload_photo(
    student_id: int,
    file: UploadFile = File(...),
    school: models.School = Depends(require_approved_school),
    db: Session = Depends(get_db),
):
    student = _own_student(db, school, student_id)
    data = await file.read(photos.MAX_BYTES + 1)
    new_name = photos.save(student.id, data)
    old = student.photo_filename
    student.photo_filename = new_name
    db.commit()
    photos.delete(old)
    return student
