import hashlib
import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from .. import emailer, models, schemas
from ..config import settings
from ..database import get_db
from ..security import current_user, hash_password, verify_password, user_permissions

RESET_TTL = timedelta(hours=1)

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _me(user: models.User) -> dict:
    school = user.school
    return {
        "id": user.id,
        "email": user.email,
        "role": user.role,
        "permissions": user_permissions(user),
        "school": {"id": school.id, "name": school.name, "status": school.status, "code": school.code}
        if school
        else None,
    }


def _email_taken(db: Session, email: str) -> bool:
    return db.scalar(select(models.User.id).where(func.lower(models.User.email) == email.lower())) is not None


@router.post("/register-school", status_code=201)
def register_school(
    payload: schemas.SchoolRegister,
    request: Request,
    db: Session = Depends(get_db),
):
    if _email_taken(db, payload.email):
        raise HTTPException(409, "An account with this email already exists")
    user = models.User(
        email=payload.email.lower(),
        password_hash=hash_password(payload.password),
        role=models.ROLE_SCHOOL,
    )
    fields = payload.model_dump(exclude={"email", "password"})
    user.school = models.School(**fields)
    db.add(user)
    db.flush()  # assigns ids, so the email can quote the application reference
    app_ref = schemas.SchoolOut.model_validate(user.school).app_ref
    try:
        emailer.application_received(user.email, user.school.name, app_ref)
    except emailer.EmailError as e:
        db.rollback()
        if e.bad_recipient:
            raise HTTPException(422, f"We couldn't deliver email to {payload.email}. Please check the address. Nothing was saved.")
        raise HTTPException(503, "We couldn't send the confirmation email right now, so the registration was not saved. Please try again in a few minutes.")
    db.commit()
    request.session.clear()
    request.session["user_id"] = user.id
    return _me(user)


@router.post("/login")
def login(payload: schemas.LoginIn, request: Request, db: Session = Depends(get_db)):
    user = db.scalar(select(models.User).where(func.lower(models.User.email) == payload.email.lower()))
    if not user or not user.is_active or not verify_password(payload.password, user.password_hash):
        raise HTTPException(401, "Incorrect email or password")
    request.session.clear()
    request.session["user_id"] = user.id
    return _me(user)


@router.post("/logout")
def logout(request: Request):
    request.session.clear()
    return {"ok": True}


@router.get("/me")
def me(user: models.User = Depends(current_user)):
    return _me(user)


@router.post("/change-password")
def change_password(
    payload: schemas.ChangePasswordIn,
    user: models.User = Depends(current_user),
    db: Session = Depends(get_db),
):
    if not verify_password(payload.current_password, user.password_hash):
        raise HTTPException(400, "Current password is incorrect")
    user.password_hash = hash_password(payload.new_password)
    db.commit()
    return {"ok": True}


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


@router.post("/forgot-password")
def forgot_password(payload: schemas.ForgotPasswordIn, db: Session = Depends(get_db)):
    """Always answers the same way, so it can't be used to discover which emails have accounts."""
    user = db.scalar(select(models.User).where(func.lower(models.User.email) == payload.email.strip().lower()))
    if user and user.is_active:
        token = secrets.token_urlsafe(32)
        db.add(models.PasswordResetToken(
            user_id=user.id,
            token_hash=_hash_token(token),
            expires_at=datetime.now(timezone.utc) + RESET_TTL,
        ))
        try:
            emailer.password_reset(user.email, f"{settings.frontend_url}/reset-password?token={token}")
        except emailer.EmailError:
            db.rollback()
            raise HTTPException(503, "We couldn't send the reset email right now. Please try again in a few minutes.")
        db.commit()
    return {"ok": True}


@router.post("/reset-password")
def reset_password(payload: schemas.ResetPasswordIn, db: Session = Depends(get_db)):
    now = datetime.now(timezone.utc)
    row = db.scalar(select(models.PasswordResetToken).where(models.PasswordResetToken.token_hash == _hash_token(payload.token)))
    if not row or row.used_at or row.expires_at < now:
        raise HTTPException(400, "This reset link is invalid or has expired. Please request a new one.")
    row.user.password_hash = hash_password(payload.new_password)
    # Spend this token and any other outstanding ones for the same account.
    db.execute(
        update(models.PasswordResetToken)
        .where(models.PasswordResetToken.user_id == row.user_id, models.PasswordResetToken.used_at.is_(None))
        .values(used_at=now)
    )
    db.commit()
    return {"ok": True}
