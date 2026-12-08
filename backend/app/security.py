"""Password hashing and the role guards. Session = signed cookie holding user_id."""
import secrets

import bcrypt
from fastapi import Depends, HTTPException, Request
from sqlalchemy.orm import Session

from . import models
from .config import settings
from .database import get_db


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode(), password_hash.encode())
    except ValueError:
        return False


def temporary_password() -> str:
    return secrets.token_urlsafe(8)


def current_user(request: Request, db: Session = Depends(get_db)) -> models.User:
    user_id = request.session.get("user_id")
    user = db.get(models.User, user_id) if user_id else None
    if not user or not user.is_active:
        request.session.clear()
        raise HTTPException(401, "Please log in")
    return user


def require_staff(user: models.User = Depends(current_user)) -> models.User:
    """Any association account: admin, reviewer or viewer."""
    if user.role not in models.STAFF_ROLES:
        raise HTTPException(403, "Association staff only")
    return user


def require_reviewer(user: models.User = Depends(require_staff)) -> models.User:
    """Can change school records (approve, reject, edit)."""
    if user.role not in (models.ROLE_ADMIN, models.ROLE_REVIEWER):
        raise HTTPException(403, "Your account can view but not change records")
    return user


def is_owner(user: models.User) -> bool:
    """The account named by ADMIN_EMAIL in .env. Only it can change roles and permissions."""
    return bool(settings.admin_email) and user.role == models.ROLE_ADMIN and user.email.lower() == settings.admin_email.lower()


def user_permissions(user: models.User) -> list[str]:
    if user.role == models.ROLE_ADMIN:
        return list(models.PERMISSIONS)
    if user.role not in models.STAFF_ROLES:
        return []
    return [p for p in (user.permissions or "").split(",") if p in models.PERMISSIONS]


def require_permission(permission: str):
    def check(user: models.User = Depends(require_staff)) -> models.User:
        if permission not in user_permissions(user):
            raise HTTPException(403, "You don't have permission to do this")
        return user
    return check


def require_admin(user: models.User = Depends(current_user)) -> models.User:
    if user.role != models.ROLE_ADMIN:
        raise HTTPException(403, "Admin access only")
    return user


def require_school(user: models.User = Depends(current_user)) -> models.School:
    """Returns the logged-in user's own school. Every school route scopes by this."""
    if user.role != models.ROLE_SCHOOL or not user.school:
        raise HTTPException(403, "School access only")
    return user.school


def require_approved_school(school: models.School = Depends(require_school)) -> models.School:
    if school.status != models.STATUS_APPROVED:
        raise HTTPException(403, "Your school must be approved by the association first")
    return school
