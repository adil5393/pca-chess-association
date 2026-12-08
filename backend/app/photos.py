"""Player photos: validated with Pillow, centre-cropped square, re-encoded as JPEG
(which also strips EXIF/location data), stored under UPLOAD_DIR/photos."""
import secrets
from io import BytesIO
from pathlib import Path

from fastapi import HTTPException
from PIL import Image, ImageOps, UnidentifiedImageError

from .config import settings

MAX_BYTES = 2 * 1024 * 1024
SIZE = 600


def photo_dir() -> Path:
    d = Path(settings.upload_dir) / "photos"
    d.mkdir(parents=True, exist_ok=True)
    return d


def save(student_id: int, data: bytes) -> str:
    if len(data) > MAX_BYTES:
        raise HTTPException(413, "Photo must be 2 MB or smaller")
    try:
        img = Image.open(BytesIO(data))
        img.load()
    except (UnidentifiedImageError, OSError):
        raise HTTPException(400, "Upload a JPG or PNG image")
    if img.format not in ("JPEG", "PNG", "WEBP"):
        raise HTTPException(400, "Upload a JPG or PNG image")
    img = ImageOps.exif_transpose(img).convert("RGB")
    img = ImageOps.fit(img, (SIZE, SIZE), Image.LANCZOS)
    name = f"{student_id}-{secrets.token_hex(6)}.jpg"
    img.save(photo_dir() / name, "JPEG", quality=85)
    return name


def path_for(name: str) -> Path:
    return photo_dir() / Path(name).name


def delete(name: str | None) -> None:
    if name:
        path_for(name).unlink(missing_ok=True)
