import logging
import os
import time
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.sessions import SessionMiddleware

from .config import settings
from .migrate import run_migrations
from .routers import activity, admin, auth, files, meta, school, users

logging.basicConfig(
    level=os.environ.get("LOG_LEVEL", "INFO").upper(),
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)
logger = logging.getLogger("pca")
http_logger = logging.getLogger("pca.http")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    if settings.run_migrations_on_startup:
        try:
            run_migrations()
        except Exception:  # pragma: no cover
            logger.exception("Migration on startup failed")
    yield


app = FastAPI(title="Pratapgarh Chess Association API", lifespan=lifespan)


@app.middleware("http")
async def log_changes(request: Request, call_next):
    """One stdout line per write request (method, path, status, ms, user). Reads stay quiet."""
    if request.method in ("GET", "HEAD", "OPTIONS"):
        return await call_next(request)
    start = time.perf_counter()
    response = await call_next(request)
    user_id = request.scope.get("session", {}).get("user_id") if "session" in request.scope else None
    http_logger.info("%s %s -> %s in %dms user=%s", request.method, request.url.path, response.status_code,
                     (time.perf_counter() - start) * 1000, user_id or "-")
    return response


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

for module in (meta, auth, school, admin, users, activity, files):
    app.include_router(module.router)
