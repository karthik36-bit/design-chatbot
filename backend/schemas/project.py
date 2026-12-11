"""Project CRUD request and response schemas."""

from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class ProjectCreate(BaseModel):
    project_name: str = Field(min_length=1, max_length=120)
    canvas_data: Dict[str, Any] = Field(default_factory=dict)
    thumbnail_url: Optional[str] = None
    width: int = Field(default=1080, ge=100, le=4096)
    height: int = Field(default=1080, ge=100, le=4096)
    category: str = Field(default="Social Media", max_length=60)


class ProjectUpdate(BaseModel):
    project_name: Optional[str] = Field(default=None, min_length=1, max_length=120)
    canvas_data: Optional[Dict[str, Any]] = None
    thumbnail_url: Optional[str] = None
    width: Optional[int] = Field(default=None, ge=100, le=4096)
    height: Optional[int] = Field(default=None, ge=100, le=4096)
    category: Optional[str] = Field(default=None, max_length=60)


class ProjectResponse(BaseModel):
    id: str
    user_id: str
    project_name: str
    canvas_data: Dict[str, Any]
    thumbnail_url: Optional[str] = None
    width: int = 1080
    height: int = 1080
    category: str = "Social Media"
    created_at: datetime
    updated_at: datetime


class ProjectListResponse(BaseModel):
    projects: List[ProjectResponse]
    total: int
