"""Age categories. A player is in U-X when they are under X on 1 January of
the season year (FIDE convention). Confirm the cutoff with the association."""
from datetime import date

from .config import settings

AGE_LIMITS = (7, 9, 11, 13, 15, 17, 19)
CATEGORIES = [f"U-{n}" for n in AGE_LIMITS]


def age_on_cutoff(dob: date, season_year: int | None = None) -> int:
    cutoff = date(season_year or settings.season_year, 1, 1)
    return cutoff.year - dob.year - ((cutoff.month, cutoff.day) < (dob.month, dob.day))


def age_category(dob: date, season_year: int | None = None) -> str | None:
    """Youngest category the player fits in; None if 19 or older."""
    age = age_on_cutoff(dob, season_year)
    for limit in AGE_LIMITS:
        if age < limit:
            return f"U-{limit}"
    return None


def birth_date_range(category: str, season_year: int | None = None) -> tuple[date, date]:
    """Inclusive DOB range for players whose youngest category is `category`."""
    year = season_year or settings.season_year
    limit = int(category.split("-")[1])
    idx = AGE_LIMITS.index(limit)
    prev = AGE_LIMITS[idx - 1] if idx else 0
    # age < limit  <=> dob > (cutoff - limit years); age >= prev <=> dob <= cutoff - prev years
    earliest = date(year - limit, 1, 2)
    latest = date(year - prev, 1, 1) if prev else date(9999, 12, 31)
    return earliest, latest
