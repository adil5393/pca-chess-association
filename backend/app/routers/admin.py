from datetime import date, datetime, timezone
from io import BytesIO

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.responses import StreamingResponse
from openpyxl import Workbook
from openpyxl.styles import Font
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload

from .. import activity, emailer, models, portal_settings, schemas
from ..categories import CATEGORIES, age_category, birth_date_range
from ..options import CLASS_BANDS
from ..database import get_db
from ..security import (
    hash_password, require_admin, require_permission, require_reviewer, require_staff, temporary_password,
)

router = APIRouter(prefix="/api/admin", tags=["admin"], dependencies=[Depends(require_staff)])


@router.get("/stats")
def stats(db: Session = Depends(get_db)):
    by_status = dict(db.execute(select(models.School.status, func.count()).group_by(models.School.status)).all())
    by_gender = dict(db.execute(select(models.Student.gender, func.count()).group_by(models.Student.gender)).all())
    dobs = db.scalars(select(models.Student.date_of_birth)).all()
    by_category = {c: 0 for c in CATEGORIES}
    for dob in dobs:
        cat = age_category(dob)
        if cat:
            by_category[cat] += 1
    fide_rated = db.scalar(select(func.count()).select_from(models.Student).where(models.Student.fide_id.isnot(None)))
    tehsils = db.scalar(
        select(func.count(func.distinct(models.School.block))).where(models.School.status == models.STATUS_APPROVED)
    )
    return {
        "schools": {s: by_status.get(s, 0) for s in models.SCHOOL_STATUSES},
        "fide_rated": fide_rated,
        "tehsils_covered": tehsils,
        "students_total": len(dobs),
        "students_by_gender": by_gender,
        "students_by_category": by_category,
    }


# ---------- schools ----------
def _school_row(school: models.School, count: int) -> dict:
    row = schemas.SchoolOut.model_validate(school).model_dump()
    return {**row, "email": school.user.email, "student_count": count}


@router.get("/schools", response_model=list[schemas.SchoolAdminRow])
def list_schools(
    status: str | None = None,
    block: str | None = None,
    q: str | None = None,
    db: Session = Depends(get_db),
):
    counts = (
        select(models.Student.school_id, func.count().label("n")).group_by(models.Student.school_id).subquery()
    )
    stmt = (
        select(models.School, func.coalesce(counts.c.n, 0))
        .outerjoin(counts, counts.c.school_id == models.School.id)
        .options(joinedload(models.School.user))
        .order_by(models.School.created_at.desc())
    )
    if status:
        stmt = stmt.where(models.School.status == status)
    if block:
        stmt = stmt.where(models.School.block == block)
    if q:
        like = f"%{q.strip()}%"
        stmt = stmt.where(or_(
            models.School.name.ilike(like),
            models.School.code.ilike(like),
            models.School.affiliation_no.ilike(like),
        ))
    return [_school_row(s, n) for s, n in db.execute(stmt).all()]


def _get_school(db: Session, school_id: int) -> models.School:
    school = db.get(models.School, school_id)
    if not school:
        raise HTTPException(404, "School not found")
    return school


@router.get("/schools/{school_id}")
def get_school(school_id: int, db: Session = Depends(get_db)):
    school = _get_school(db, school_id)
    return {
        "school": _school_row(school, len(school.students)),
        "students": [schemas.StudentOut.model_validate(s) for s in school.students],
    }


def _next_school_code(db: Session) -> str:
    # Codes are PCA-SCH-001, 002, ... in order of first approval.
    last = db.scalar(select(func.max(models.School.code)).where(models.School.code.like("PCA-SCH-%")))
    n = int(last.rsplit("-", 1)[1]) + 1 if last else 1
    return f"PCA-SCH-{n:03d}"


def _notify(db: Session, action: str, send, to: str, *args) -> None:
    """Email the school before committing; if it can't be sent, undo the change."""
    try:
        send(to, *args)
    except emailer.EmailError as e:
        db.rollback()
        raise HTTPException(502, f"Not {action}: the email to {to} couldn't be sent ({e}). Nothing was changed.")


@router.post("/schools/{school_id}/approve", response_model=schemas.SchoolOut)
def approve_school(
    school_id: int, request: Request, db: Session = Depends(get_db), me: models.User = Depends(require_reviewer)
):
    school = _get_school(db, school_id)
    was = school.status
    if not school.code:
        school.code = _next_school_code(db)
    school.status = models.STATUS_APPROVED
    school.rejection_reason = None
    school.reviewed_at = datetime.now(timezone.utc)
    db.flush()
    activity.record(db, request, me, "school.approved", f"{me.email} approved {school.name} as {school.code}",
                    ("school", school.id), {"previous_status": was, "school_code": school.code})
    _notify(db, "approved", emailer.school_approved, school.user.email, school.name, school.code)
    db.commit()
    return school


@router.post("/schools/{school_id}/reject", response_model=schemas.SchoolOut)
def reject_school(
    school_id: int, payload: schemas.RejectIn, request: Request,
    db: Session = Depends(get_db), me: models.User = Depends(require_reviewer),
):
    school = _get_school(db, school_id)
    activity.record(db, request, me, "school.rejected", f"{me.email} rejected {school.name}",
                    ("school", school.id), {"previous_status": school.status, "reason": payload.reason})
    school.status = models.STATUS_REJECTED
    school.rejection_reason = payload.reason
    school.reviewed_at = datetime.now(timezone.utc)
    db.flush()
    _notify(db, "rejected", emailer.school_rejected, school.user.email, school.name, payload.reason)
    db.commit()
    return school


@router.put("/schools/{school_id}", response_model=schemas.SchoolOut)
def edit_school(
    school_id: int, payload: schemas.SchoolFields, request: Request,
    db: Session = Depends(get_db), me: models.User = Depends(require_reviewer),
):
    school = _get_school(db, school_id)
    diff = activity.changes(school, payload.model_dump())
    if diff:
        activity.record(db, request, me, "school.edited", f"{me.email} edited the details of {school.name}", ("school", school.id), diff)
    for k, v in payload.model_dump().items():
        setattr(school, k, v)
    db.commit()
    return school


@router.post("/schools/{school_id}/reset-password")
def reset_school_password(
    school_id: int, request: Request, db: Session = Depends(get_db), me: models.User = Depends(require_admin)
):
    """No email flow yet: the admin resets it and reads the new password to the school."""
    school = _get_school(db, school_id)
    password = temporary_password()
    school.user.password_hash = hash_password(password)
    activity.record(db, request, me, "auth.password_reset_by_admin",
                    f"{me.email} generated a temporary password for {school.name}", ("school", school.id))
    db.commit()
    return {"email": school.user.email, "temporary_password": password}


# ---------- portal settings ----------
def _settings_out(db: Session) -> dict:
    cap = portal_settings.max_players(db)
    row = db.get(models.AppSetting, portal_settings.MAX_PLAYERS)
    counts = (
        select(func.count(models.Student.id).label("n"))
        .group_by(models.Student.school_id)
        .subquery()
    )
    return {
        "max_players_per_school": cap,
        "from_env": row is None,
        "updated_at": row.updated_at if row else None,
        "updated_by": row.updated_by.email if row and row.updated_by else None,
        "schools_at_or_over_cap": db.scalar(select(func.count()).select_from(counts).where(counts.c.n >= cap)) or 0,
    }


@router.get("/settings")
def get_settings(db: Session = Depends(get_db)):
    return _settings_out(db)


@router.put("/settings")
def update_settings(
    payload: schemas.PortalSettingsIn,
    request: Request,
    db: Session = Depends(get_db),
    user: models.User = Depends(require_permission("settings")),
):
    """Lowering the cap never removes players: schools already over it just can't add more."""
    old = portal_settings.max_players(db)
    portal_settings.set_value(db, portal_settings.MAX_PLAYERS, str(payload.max_players_per_school), user)
    if old != payload.max_players_per_school:
        activity.record(db, request, user, "settings.player_cap",
                        f"{user.email} changed the player cap from {old} to {payload.max_players_per_school}",
                        details={"max_players_per_school": [old, payload.max_players_per_school]})
    db.commit()
    return _settings_out(db)


# ---------- students ----------
def _student_query(
    school_id: int | None, gender: str | None, category: str | None, q: str | None, class_band: str | None = None
):
    stmt = (
        select(models.Student)
        .join(models.School)
        .options(joinedload(models.Student.school))
        .order_by(models.School.name, models.Student.full_name)
    )
    if school_id:
        stmt = stmt.where(models.Student.school_id == school_id)
    if gender:
        stmt = stmt.where(models.Student.gender == gender)
    if category:
        if category not in CATEGORIES:
            raise HTTPException(400, f"Category must be one of {', '.join(CATEGORIES)}")
        earliest, latest = birth_date_range(category)
        stmt = stmt.where(models.Student.date_of_birth.between(earliest, latest))
    if class_band:
        if class_band not in CLASS_BANDS:
            raise HTTPException(400, f"Class band must be one of {', '.join(CLASS_BANDS)}")
        stmt = stmt.where(models.Student.student_class.in_(CLASS_BANDS[class_band]))
    if q:
        like = f"%{q.strip()}%"
        stmt = stmt.where(or_(models.Student.full_name.ilike(like), models.Student.reg_no.ilike(like)))
    return stmt


def _student_row(s: models.Student) -> dict:
    return {
        **schemas.StudentOut.model_validate(s).model_dump(),
        "school_name": s.school.name,
        "school_block": s.school.block,
    }


@router.get("/students", response_model=list[schemas.StudentAdminRow])
def list_students(
    school_id: int | None = None,
    gender: str | None = None,
    category: str | None = None,
    class_band: str | None = None,
    q: str | None = None,
    db: Session = Depends(get_db),
):
    stmt = _student_query(school_id, gender, category, q, class_band)
    return [_student_row(s) for s in db.scalars(stmt).unique()]


@router.get("/students/export.xlsx")
def export_students(
    school_id: int | None = None,
    gender: str | None = None,
    category: str | None = None,
    class_band: str | None = None,
    q: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    wb = Workbook()
    ws = wb.active
    ws.title = "Players"
    headers = ["Reg No", "Name", "Gender", "Date of Birth", "Category", "Class", "School", "School Code", "Tehsil",
               "Guardian", "Guardian Phone", "FIDE ID", "AICF ID"]
    ws.append(headers)
    for cell in ws[1]:
        cell.font = Font(bold=True)
    for s in db.scalars(_student_query(school_id, gender, category, q, class_band)).unique():
        ws.append([s.reg_no, s.full_name, s.gender, s.date_of_birth, age_category(s.date_of_birth),
                   s.student_class, s.school.name, s.school.code, s.school.block, s.guardian_name,
                   s.guardian_phone, s.fide_id, s.aicf_id])
    for col, width in zip("ABCDEFGHIJKLM", (14, 28, 7, 13, 9, 7, 36, 12, 12, 24, 14, 12, 14)):
        ws.column_dimensions[col].width = width
    ws.freeze_panes = "A2"
    buf = BytesIO()
    wb.save(buf)
    buf.seek(0)
    filename = f"pca-players-{date.today().isoformat()}.xlsx"
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
