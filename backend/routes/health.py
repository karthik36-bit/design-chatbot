"""Health and system status endpoint."""

from fastapi import APIRouter
from config import get_settings

router = APIRouter(tags=["Health"])


@router.get("/health")
async def health_check() -> dict:
    settings = get_settings()
    return {
        "status": "ok",
        "service": settings.app_name,
        "version": settings.app_version,
        "groq_configured": settings.has_groq,
        "supabase_configured": settings.has_supabase,
        "image_gen_configured": settings.has_image_gen_key,
    }
