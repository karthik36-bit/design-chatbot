"""File upload and user asset library routes."""

from typing import Optional
from fastapi import APIRouter, Depends, File, Form, Request, UploadFile

from services.storage_service import handle_image_upload
from services.supabase_service import list_assets
from utils.rate_limit import rate_limiter
from utils.security import AuthenticatedUser, get_current_user

router = APIRouter(prefix="/uploads", tags=["Uploads & Assets"])


@router.post("")
async def upload_asset(
    request: Request,
    file: UploadFile = File(...),
    project_id: Optional[str] = Form(default=None),
    user: AuthenticatedUser = Depends(get_current_user),
) -> dict:
    rate_limiter.check(request)
    base_url = str(request.base_url).rstrip("/")
    asset = await handle_image_upload(
        file=file,
        user_id=user.id,
        project_id=project_id,
        base_url=base_url,
    )
    return {"asset": asset}


@router.get("")
async def get_user_assets(
    user: AuthenticatedUser = Depends(get_current_user),
) -> dict:
    assets = await list_assets(user.id)
    return {"assets": assets}
