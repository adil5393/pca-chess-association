"""Staff notifications: the activity log, newest first, with an unread count per staff user."""
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import and_, func, or_, select
from sqlalchemy.orm import Session

from .. import models
from ..activity import CATEGORIES, QUIET_ACTIONS
from ..database import get_db
from ..security import require_staff

router = APIRouter(prefix="/api/admin/activity", tags=["activity"])


def _unread_filter(me: models.User):
    conds = [
        models.ActivityLog.action.notin_(QUIET_ACTIONS),
        or_(models.ActivityLog.actor_id.is_(None), models.ActivityLog.actor_id != me.id),
    ]
    if me.notifications_seen_at:
        conds.append(models.ActivityLog.created_at > me.notifications_seen_at)
    return and_(*conds)


def _row(e: models.ActivityLog, me: models.User, full: bool = False) -> dict:
    seen = me.notifications_seen_at
    out = {
        "id": e.id,
        "created_at": e.created_at,
        "actor_email": e.actor_email,
        "actor_role": e.actor_role,
        "action": e.action,
        "summary": e.summary,
        "target_type": e.target_type,
        "target_id": e.target_id,
        "has_details": bool(e.details),
        "unread": e.action not in QUIET_ACTIONS and e.actor_id != me.id and (seen is None or e.created_at > seen),
    }
    if full:
        out["details"] = e.details or {}
        out["ip"] = e.ip
    return out


@router.get("")
def list_activity(
    category: str | None = None,
    q: str | None = None,
    before_id: int | None = None,
    limit: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
    me: models.User = Depends(require_staff),
):
    stmt = select(models.ActivityLog)
    if category:
        if category not in CATEGORIES:
            raise HTTPException(422, f"Category must be one of {', '.join(CATEGORIES)}")
        stmt = stmt.where(or_(*[models.ActivityLog.action.startswith(p) for p in CATEGORIES[category]]))
    if q:
        like = f"%{q.strip()}%"
        stmt = stmt.where(or_(models.ActivityLog.summary.ilike(like), models.ActivityLog.actor_email.ilike(like)))
    if before_id:
        stmt = stmt.where(models.ActivityLog.id < before_id)
    rows = db.scalars(stmt.order_by(models.ActivityLog.id.desc()).limit(limit + 1)).all()
    more = len(rows) > limit
    rows = rows[:limit]
    return {
        "items": [_row(e, me) for e in rows],
        "next_before_id": rows[-1].id if more and rows else None,
        "unread": db.scalar(select(func.count(models.ActivityLog.id)).where(_unread_filter(me))) or 0,
    }


@router.get("/unread")
def unread_count(db: Session = Depends(get_db), me: models.User = Depends(require_staff)):
    return {"unread": db.scalar(select(func.count(models.ActivityLog.id)).where(_unread_filter(me))) or 0}


@router.post("/seen")
def mark_seen(db: Session = Depends(get_db), me: models.User = Depends(require_staff)):
    me.notifications_seen_at = datetime.now(timezone.utc)
    db.commit()
    return {"unread": 0}


@router.get("/{entry_id}")
def get_entry(entry_id: int, db: Session = Depends(get_db), me: models.User = Depends(require_staff)):
    e = db.get(models.ActivityLog, entry_id)
    if not e:
        raise HTTPException(404, "Not found")
    return _row(e, me, full=True)
