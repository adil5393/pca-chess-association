"""Create (or reset the password of) the admin account from ADMIN_EMAIL / ADMIN_PASSWORD.
Run `alembic upgrade head` first.

    python -m app.seed_admin
"""
from sqlalchemy import func, select

from . import models
from .config import settings
from .database import SessionLocal
from .security import hash_password


def main() -> None:
    if not settings.admin_email or not settings.admin_password:
        raise SystemExit("Set ADMIN_EMAIL and ADMIN_PASSWORD first")
    with SessionLocal() as db:
        email = settings.admin_email.lower()
        user = db.scalar(select(models.User).where(func.lower(models.User.email) == email))
        if user:
            user.password_hash = hash_password(settings.admin_password)
            user.role = models.ROLE_ADMIN
            user.is_active = True
            print(f"Updated admin {email}")
        else:
            db.add(models.User(email=email, password_hash=hash_password(settings.admin_password),
                               role=models.ROLE_ADMIN))
            print(f"Created admin {email}")
        db.commit()


if __name__ == "__main__":
    main()
