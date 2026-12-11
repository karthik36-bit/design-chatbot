"""Dedicated image generation endpoints (separate from Groq text assistant)."""

from fastapi import APIRouter, Depends, Request

from schemas.image import ImageGenerationRequest, ImageGenerationResponse
from services.image_gen_service import generate_design_image
from services.supabase_service import save_asset_record
from utils.rate_limit import rate_limiter
from utils.security import AuthenticatedUser, get_current_user

router = APIRouter(prefix="/images", tags=["Image Generation"])


@router.post("/generate", response_model=ImageGenerationResponse)
async def generate_image_asset(
    request: Request,
    payload: ImageGenerationRequest,
    user: AuthenticatedUser = Depends(get_current_user),
) -> ImageGenerationResponse:
    rate_limiter.check(request)
    result = await generate_design_image(payload)
    await save_asset_record(
        user_id=user.id,
        project_id=payload.project_id,
        asset_url=result.image_url,
        asset_type=f"ai-{payload.kind}",
        filename=f"{payload.prompt[:32]}.png",
    )
    return result
