"""Tests run against a real Postgres database named in TEST_DATABASE_URL
(default: pca_test on localhost). It is wiped and migrated once per session."""
import os

TEST_DB = os.environ.get("TEST_DATABASE_URL", "postgresql+psycopg2://pca:pca@localhost:5432/pca_test")
os.environ["DATABASE_URL"] = TEST_DB
os.environ["RUN_MIGRATIONS"] = "false"
os.environ["ADMIN_EMAIL"] = "admin@example.com"
os.environ["ADMIN_PASSWORD"] = "admin-pass-123"

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import text  # noqa: E402

from app.database import engine  # noqa: E402
from app.main import app
from app.migrate import run_migrations  # noqa: E402


@pytest.fixture(scope="session", autouse=True)
def _schema():
    with engine.begin() as conn:
        conn.execute(text("DROP SCHEMA public CASCADE; CREATE SCHEMA public;"))
    run_migrations()
    from app.seed_admin import main as seed_admin
    seed_admin()
    yield


@pytest.fixture
def client():
    return TestClient(app)
