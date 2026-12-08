import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.sessions import SessionMiddleware

from .config import settings
from .migrate import run_migrations
from .routers import admin, auth, files, meta, school, users

logger = logging.getLogger("pca")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    if settings.run_migrations_on_startup:
        try:
            run_migrations()
        except Exception:  # pragma: no cover
            logger.exception("Migration on startup failed")
    yield


app = FastAPI(title="Pratapgarh Chess Association API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(
    SessionMiddleware,
    secret_key=settings.session_secret,
    session_cookie="pca_session",
    same_site="lax",
    https_only=settings.session_https_only,
    max_age=60 * 60 * 24 * 7,
)

for module in (meta, auth, school, admin, users, files):
    app.include_router(module.router)
