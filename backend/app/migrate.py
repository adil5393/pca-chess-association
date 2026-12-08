from pathlib import Path

_ROOT = Path(__file__).resolve().parent.parent


def run_migrations() -> None:
    """alembic upgrade head, callable from code (startup, seed script, tests)."""
    from alembic import command
    from alembic.config import Config

    cfg = Config(str(_ROOT / "alembic.ini"))
    cfg.set_main_option("script_location", str(_ROOT / "migrations"))
    command.upgrade(cfg, "head")
