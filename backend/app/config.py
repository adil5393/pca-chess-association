import os
from datetime import date
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parent.parent / ".env")
load_dotenv(Path(__file__).resolve().parent.parent.parent / ".env")


class Settings:
    """All configuration comes from environment variables."""

    database_url: str = os.environ.get(
        "DATABASE_URL", "postgresql+psycopg2://pca:pca@localhost:5432/pca"
    )
    cors_origins: str = os.environ.get("CORS_ORIGINS", "http://localhost:5173")
    session_secret: str = os.environ.get("SESSION_SECRET", "dev-insecure-secret-change-me")
    session_https_only: bool = os.environ.get("SESSION_HTTPS_ONLY", "false").lower() == "true"
    # First admin account, created by `python -m app.seed_admin` (idempotent).
    admin_email: str = os.environ.get("ADMIN_EMAIL", "")
    admin_password: str = os.environ.get("ADMIN_PASSWORD", "")
    # Season year that age categories are computed against (age on 1 January).
    season_year: int = int(os.environ.get("SEASON_YEAR", str(date.today().year)))
    # How many players one school may register.
    max_players_per_school: int = int(os.environ.get("MAX_PLAYERS_PER_SCHOOL", "20"))
    # Off by default: migrations are run by hand with `alembic upgrade head`.
    run_migrations_on_startup: bool = os.environ.get("RUN_MIGRATIONS", "false").lower() == "true"

    # Public URL of the site, used in emailed links (password reset).
    frontend_url: str = os.environ.get("FRONTEND_URL", "http://localhost:5173").rstrip("/")
    # Where uploaded player photos are stored.
    upload_dir: str = os.environ.get("UPLOAD_DIR", str(Path(__file__).resolve().parent.parent / "uploads"))

    # Outgoing email. With no SMTP_HOST, emails are printed to the server log instead.
    smtp_host: str = os.environ.get("SMTP_HOST", "")
    smtp_port: int = int(os.environ.get("SMTP_PORT", "587"))
    smtp_user: str = os.environ.get("SMTP_USER", "")
    smtp_password: str = os.environ.get("SMTP_PASSWORD", "")
    # "starttls" (port 587), "ssl" (port 465) or "none"
    smtp_security: str = os.environ.get("SMTP_SECURITY", "starttls").lower()
    # Optional PEM file of extra CA certificates to trust for SMTP, on top of the system ones.
    # For antivirus that inspects mail traffic (e.g. Norton) on a dev machine.
    smtp_ca_file: str = os.environ.get("SMTP_CA_FILE", "")
    mail_from: str = os.environ.get("MAIL_FROM", "") or os.environ.get("SMTP_USER", "")
    # Shown to schools as the association's contact address.
    office_email: str = os.environ.get("OFFICE_EMAIL", "")

    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


settings = Settings()
