from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .. import models, portal_settings
from ..categories import CATEGORIES
from ..config import settings
from ..database import get_db
from ..options import BOARDS, CLASS_BANDS, CLASSES, GENDERS, TEHSILS

router = APIRouter(prefix="/api", tags=["meta"])


@router.get("/health")
def health():
    return {"status": "ok"}


@router.get("/meta")
def meta(db: Session = Depends(get_db)):
    """Dropdown values and public settings for the frontend, so they live in one place."""
    return {
        "boards": BOARDS,
        "genders": GENDERS,
        "tehsils": TEHSILS,
        "classes": CLASSES,
        "class_bands": list(CLASS_BANDS),
        "categories": CATEGORIES,
        "season_year": settings.season_year,
        "office_email": settings.office_email,
        "max_players": portal_settings.max_players(db),
    }


@router.get("/public/stats")
def public_stats(db: Session = Depends(get_db)):
    """Headline numbers for the landing page. Approved schools only."""
    approved = models.School.status == models.STATUS_APPROVED
    return {
        "schools": db.scalar(select(func.count()).select_from(models.School).where(approved)),
        "players": db.scalar(select(func.count()).select_from(models.Student).join(models.School).where(approved)),
        "tehsils_covered": db.scalar(select(func.count(func.distinct(models.School.block))).where(approved)),
        "tehsils_total": len(TEHSILS),
    }
