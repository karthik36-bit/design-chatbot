"""Domain entity models aligned with Supabase PostgreSQL tables."""

from datetime import datetime
from typing import Any, Dict, Optional
from pydantic import BaseModel, Field


class UserRecord(BaseModel):
    id: str
    email: str
    created_at: datetime


class ProjectRecord(BaseModel):
    id: str
    user_id: str
    project_name: str
    canvas_data: Dict[str, Any] = Field(default_factory=dict)
    thumbnail_url: Optional[str] = None
    width: int = 1080
    height: int = 1080
    category: str = "Social Media"
    created_at: datetime
    updated_at: datetime


class ChatHistoryRecord(BaseModel):
    id: str
    user_id: str
    project_id: str
    role: str
    message: str
    actions: list[Dict[str, Any]] = Field(default_factory=list)
    created_at: datetime


class AssetRecord(BaseModel):
    id: str
    user_id: str
    project_id: Optional[str] = None
    asset_url: str
    asset_type: str
    filename: str = "asset.png"
    created_at: datetime
