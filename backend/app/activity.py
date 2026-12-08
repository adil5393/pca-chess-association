"""The activity log: who changed what, when, from where. Written in the same transaction as the
change it describes, so a rolled-back change leaves no entry. Every entry is also logged to stdout."""
import logging
from datetime import date, datetime
from typing import Any

from fastapi import Request
from sqlalchemy.orm import Session

from . import models

logger = logging.getLogger("pca.activity")

# Shown under "Sign-ins" and left out of the unread badge, which is for actual changes.
QUIET_ACTIONS = {"auth.login", "auth.logout", "auth.login_failed"}

CATEGORIES = {
    "schools": ("school.",),
    "players": ("player.",),
    "staff": ("staff.", "settings."),
    "accounts": ("auth.password", "auth.reset"),
    "signins": ("auth.login", "auth.logout"),
}


def client_ip(request: Request | None) -> str | None:
    if request is None:
        return None
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()[:64]
    return request.headers.get("x-real-ip") or (request.client.host if request.client else None)


def _plain(v: Any) -> Any:
    if isinstance(v, (date, datetime)):
        return v.isoformat()
    return v


def changes(obj: Any, data: dict) -> dict:
    """{field: [old, new]} for each field in data whose value differs on obj."""
    out = {}
    for k, new in data.items():
        old = getattr(obj, k, None)
        if _plain(old) != _plain(new):
            out[k] = [_plain(old), _plain(new)]
    return out


def record(
    db: Session,
    request: Request | None,
    actor: models.User | None,
    action: str,
    summary: str,
    target: tuple[str, int | None] | None = None,
    details: dict | None = None,
    actor_email: str | None = None,
) -> None:
    entry = models.ActivityLog(
        actor_id=actor.id if actor else None,
        actor_email=actor.email if actor else actor_email,
        actor_role=actor.role if actor else None,
        action=action,
        summary=summary,
        target_type=target[0] if target else None,
        target_id=target[1] if target else None,
        details={k: _plain(v) for k, v in details.items()} if details else None,
        ip=client_ip(request),
    )
    db.add(entry)
    logger.info("%s | %s | %s", action, entry.actor_email or "-", summary)
