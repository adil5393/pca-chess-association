"""Association staff accounts, managed by admins.

Roles: admin (everything, including this page), reviewer (approve/reject/edit schools),
viewer (read-only). New staff get an emailed link to set their own password; until they
use it their password hash is a placeholder that can never match."""
import hashlib
import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from .. import activity, emailer, models, schemas
from ..config import settings
from ..database import get_db
from ..security import hash_password, is_owner, require_admin, user_permissions

router = APIRouter(prefix="/api/admin/users", tags=["users"], dependencies=[Depends(require_admin)])

INVITE_TTL = timedelta(days=3)
_UNSET = "!invited"  # not a bcrypt hash, so no password can ever match it


def _out(user: models.User) -> dict:
    return schemas.StaffUserOut(
        id=user.id, email=user.email, role=user.role, is_active=user.is_active, created_at=user.created_at,
        password_set=not user.password_hash.startswith("!"), permissions=user_permissions(user), is_owner=is_owner(user),
    ).model_dump()


def _owner_only(me: models.User, what: str) -> None:
    if not is_owner(me):
        raise HTTPException(403, f"Only the main admin account can {what}")


def _not_owner(user: models.User, me: models.User) -> None:
    """Nobody but the main admin can touch the main admin's account."""
    if is_owner(user) and user.id != me.id:
        raise HTTPException(403, "The main admin account can only be changed by itself")


def _clean_permissions(perms: list[str]) -> str:
    unknown = [p for p in perms if p not in models.PERMISSIONS]
    if unknown:
        raise HTTPException(422, f"Unknown permission: {', '.join(unknown)}")
    return ",".join(sorted(set(perms)))


def _check_role(role: str) -> None:
    if role not in models.STAFF_ROLES:
        raise HTTPException(422, f"Role must be one of {', '.join(models.STAFF_ROLES)}")


def _staff(db: Session, user_id: int) -> models.User:
    user = db.get(models.User, user_id)
    if not user or user.role not in models.STAFF_ROLES:
        raise HTTPException(404, "User not found")
    return user


def _invite(db: Session, user: models.User) -> str:
    """Issues a fresh set-password link (spending older ones) and emails it. Caller commits."""
    now = datetime.now(timezone.utc)
    db.execute(
        update(models.PasswordResetToken)
        .where(models.PasswordResetToken.user_id == user.id, models.PasswordResetToken.used_at.is_(None))
        .values(used_at=now)
    )
    token = secrets.token_urlsafe(32)
    db.add(models.PasswordResetToken(
        user_id=user.id,
        token_hash=hashlib.sha256(token.encode()).hexdigest(),
        expires_at=now + INVITE_TTL,
    ))
    db.flush()
    link = f"{settings.frontend_url}/reset-password?token={token}&invite=1"
    try:
        emailer.staff_invite(user.email, user.role, link)
    except emailer.EmailError as e:
        db.rollback()
        raise HTTPException(502, f"The invite email to {user.email} couldn't be sent ({e}). Nothing was changed.")
    return link


@router.get("", response_model=list[schemas.StaffUserOut])
def list_staff(db: Session = Depends(get_db)):
    users = db.scalars(
        select(models.User).where(models.User.role.in_(models.STAFF_ROLES)).order_by(models.User.created_at)
    ).all()
    return [_out(u) for u in users]


@router.post("", status_code=201)
def create_staff(
    payload: schemas.StaffCreateIn, request: Request,
    db: Session = Depends(get_db), me: models.User = Depends(require_admin),
):
    _check_role(payload.role)
    if payload.role == models.ROLE_ADMIN or payload.permissions:
        _owner_only(me, "create admins or grant extra permissions")
    if db.scalar(select(models.User.id).where(func.lower(models.User.email) == payload.email)):
        raise HTTPException(409, "An account with this email already exists")
    user = models.User(
        email=payload.email,
        password_hash=hash_password(payload.password) if payload.password else _UNSET,
        role=payload.role,
        permissions=_clean_permissions(payload.permissions),
    )
    db.add(user)
    db.flush()
    how = "with a password set by the admin" if payload.password else "by email invite"
    activity.record(db, request, me, "staff.created", f"{me.email} added {user.email} as {user.role} ({how})",
                    ("user", user.id), {"role": user.role, "permissions": user_permissions(user), "method": how})
    link = None if payload.password else _invite(db, user)
    db.commit()
    return {"user": _out(user), "invite_link": link}


@router.post("/{user_id}/invite")
def resend_invite(
    user_id: int, request: Request, db: Session = Depends(get_db), me: models.User = Depends(require_admin)
):
    """Sends a new set-password link. Also works as a password reset for staff."""
    user = _staff(db, user_id)
    _not_owner(user, me)
    if user.role == models.ROLE_ADMIN:
        _owner_only(me, "reset another admin's password")
    if not user.is_active:
        raise HTTPException(400, "Reactivate this account first")
    activity.record(db, request, me, "staff.invite_sent", f"{me.email} sent a set-password link to {user.email}", ("user", user.id))
    link = _invite(db, user)
    db.commit()
    return {"user": _out(user), "invite_link": link}


@router.put("/{user_id}/password")
def set_staff_password(
    user_id: int, payload: schemas.StaffPasswordIn, request: Request,
    db: Session = Depends(get_db), me: models.User = Depends(require_admin),
):
    """For when email isn't an option: the admin sets the password and shares it directly."""
    user = _staff(db, user_id)
    _not_owner(user, me)
    if user.id == me.id:
        raise HTTPException(400, "Change your own password from your account instead")
    if user.role == models.ROLE_ADMIN:
        _owner_only(me, "reset another admin's password")
    user.password_hash = hash_password(payload.password)
    activity.record(db, request, me, "staff.password_set", f"{me.email} set a new password for {user.email}", ("user", user.id))
    db.commit()
    return _out(user)


@router.put("/{user_id}", response_model=schemas.StaffUserOut)
def update_staff(
    user_id: int,
    payload: schemas.StaffUpdateIn,
    request: Request,
    db: Session = Depends(get_db),
    me: models.User = Depends(require_admin),
):
    user = _staff(db, user_id)
    if user.id == me.id:
        raise HTTPException(400, "You can't change your own role or deactivate yourself")
    _not_owner(user, me)
    if (payload.role is not None and payload.role != user.role) or payload.permissions is not None:
        _owner_only(me, "change roles or permissions")
    if user.role == models.ROLE_ADMIN and payload.is_active is False:
        _owner_only(me, "deactivate an admin")
    before = {"role": user.role, "is_active": user.is_active, "permissions": user_permissions(user)}
    if payload.role is not None:
        _check_role(payload.role)
        user.role = payload.role
    if payload.is_active is not None:
        user.is_active = payload.is_active
    if payload.permissions is not None:
        user.permissions = _clean_permissions(payload.permissions)
    db.flush()
    active_admins = db.scalar(
        select(func.count(models.User.id)).where(models.User.role == models.ROLE_ADMIN, models.User.is_active.is_(True))
    )
    if not active_admins:
        db.rollback()
        raise HTTPException(400, "There must always be at least one active admin")
    after = {"role": user.role, "is_active": user.is_active, "permissions": user_permissions(user)}
    diff = {k: [before[k], after[k]] for k in before if before[k] != after[k]}
    if diff:
        what = ("deactivated" if diff.get("is_active") == [True, False] else "reactivated" if "is_active" in diff
                else "changed the access of")
        activity.record(db, request, me, "staff.updated", f"{me.email} {what} {user.email}", ("user", user.id), diff)
    db.commit()
    return _out(user)
