from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from .. import models, photos
from ..database import get_db
from ..security import current_user

router = APIRouter(prefix="/api/photos", tags=["photos"])


@router.get("/students/{student_id}")
def student_photo(student_id: int, user: models.User = Depends(current_user), db: Session = Depends(get_db)):
    """Only association staff or the student's own school can see the photo."""
    student = db.get(models.Student, student_id)
    allowed = student and (
        user.role in models.STAFF_ROLES or (user.school is not None and user.school.id == student.school_id)
    )
    if not allowed or not student.photo_filename:
        raise HTTPException(404, "No photo")
    path = photos.path_for(student.photo_filename)
    if not path.exists():
        raise HTTPException(404, "No photo")
    return FileResponse(path, media_type="image/jpeg", headers={"Cache-Control": "private, max-age=86400"})
