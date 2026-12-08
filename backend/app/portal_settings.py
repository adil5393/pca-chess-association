"""Settings stored in the database (app_settings), falling back to .env defaults."""
from sqlalchemy.orm import Session

from . import models
from .config import settings

MAX_PLAYERS = "max_players_per_school"


def max_players(db: Session) -> int:
    row = db.get(models.AppSetting, MAX_PLAYERS)
    try:
        return int(row.value) if row else settings.max_players_per_school
    except ValueError:
        return settings.max_players_per_school


def set_value(db: Session, key: str, value: str, user: models.User) -> models.AppSetting:
    row = db.get(models.AppSetting, key) or models.AppSetting(key=key, value=value)
    row.value = value
    row.updated_by_id = user.id
    db.add(row)
    return row
