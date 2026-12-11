"""Schemas for AI image generation (separate from Groq text chat)."""

from typing import Literal, Optional
from pydantic import BaseModel, Field


class ImageGenerationRequest(BaseModel):
    prompt: str = Field(min_length=2, max_length=1000)
    style: Literal["photorealistic", "illustration", "minimal", "3d-render", "abstract"] = "minimal"
    aspect_ratio: Literal["1:1", "16:9", "9:16", "4:5"] = "1:1"
    kind: Literal["asset", "background"] = "asset"
    project_id: Optional[str] = None


class ImageGenerationResponse(BaseModel):
    image_url: str
    prompt: str
    provider: str
    width: int
    height: int
    kind: str
