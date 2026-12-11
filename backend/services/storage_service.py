"""Validated file upload & storage service (Supabase Storage + safe local fallback)."""

from pathlib import Path
import uuid
from fastapi import HTTPException, UploadFile, status

from config import BASE_DIR, get_settings
from services.supabase_service import get_supabase_client, save_asset_record
from utils.logger import logger
from utils.security import sanitize_filename

UPLOADS_DIR = BASE_DIR / "uploads"


async def handle_image_upload(
    file: UploadFile,
    user_id: str,
    project_id: str | None = None,
    base_url: str = "http://localhost:8000",
) -> dict:
    """Validate file MIME type, size, and store in Supabase Storage or local uploads directory."""
    settings = get_settings()
    content_type = (file.content_type or "").lower()
    if content_type not in settings.allowed_image_mime_types:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file type '{content_type}'. Allowed: PNG, JPG, WEBP, SVG.",
        )

    raw = await file.read()
    if len(raw) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )
    if len(raw) > settings.max_upload_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="File exceeds 10 MB upload limit.",
        )

    safe_name = sanitize_filename(file.filename or "upload.png")
    unique_name = f"{uuid.uuid4().hex[:12]}_{safe_name}"
    storage_path = f"{user_id}/{unique_name}"
    public_url = ""

    client = get_supabase_client()
    if client is not None:
        try:
            client.storage.from_(settings.supabase_storage_bucket).upload(
                path=storage_path,
                file=raw,
                file_options={"content-type": content_type},
            )
            public_url = client.storage.from_(settings.supabase_storage_bucket).get_public_url(storage_path)
        except Exception as exc:
            logger.warning("Supabase Storage upload failed (%s); falling back to local disk.", exc)

    if not public_url:
        user_dir = UPLOADS_DIR / user_id
        user_dir.mkdir(parents=True, exist_ok=True)
        dest: Path = user_dir / unique_name
        dest.write_bytes(raw)
        public_url = f"{base_url.rstrip('/')}/uploads/{user_id}/{unique_name}"

    asset = await save_asset_record(
        user_id=user_id,
        project_id=project_id,
        asset_url=public_url,
        asset_type=content_type,
        filename=safe_name,
    )
    return asset
