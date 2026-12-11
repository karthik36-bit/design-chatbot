"""Strict Pydantic schemas for AI chat and allowlisted canvas commands."""

from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field

AllowedActionType = Literal[
    "add_text",
    "add_shape",
    "add_image",
    "set_background",
    "update_text",
    "update_color",
    "update_position",
    "update_size",
    "delete_element",
    "duplicate_element",
    "align_elements",
    "suggest_layout",
]


class CanvasElementSummary(BaseModel):
    id: str
    type: str
    name: Optional[str] = None
    text: Optional[str] = None
    left: float = 0
    top: float = 0
    width: float = 0
    height: float = 0
    fill: Optional[str] = None
    stroke: Optional[str] = None
    fontSize: Optional[float] = None
    fontFamily: Optional[str] = None
    fontWeight: Optional[str] = None
    opacity: Optional[float] = 1.0
    angle: Optional[float] = 0.0
    role: Optional[str] = None


class CanvasContext(BaseModel):
    width: int = Field(default=1080, ge=100, le=4096)
    height: int = Field(default=1080, ge=100, le=4096)
    background_color: str = Field(default="#0f172a")
    object_count: int = Field(default=0, ge=0)
    elements: List[CanvasElementSummary] = Field(default_factory=list)
    selected_element_ids: List[str] = Field(default_factory=list)
    selected_element: Optional[CanvasElementSummary] = None


class ChatMessageInput(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=6000)


class AIChatRequest(BaseModel):
    project_id: Optional[str] = None
    prompt: str = Field(min_length=1, max_length=3000)
    canvas_context: CanvasContext
    history: List[ChatMessageInput] = Field(default_factory=list)
    stream: bool = False


class DesignAction(BaseModel):
    """Single validated canvas action returned by AI and executed safely on Fabric.js."""

    action: AllowedActionType
    target_id: Optional[str] = None
    params: Dict[str, Any] = Field(default_factory=dict)
    description: str = Field(default="")
    requires_confirmation: bool = False


class AIChatResponse(BaseModel):
    message: str
    actions: List[DesignAction] = Field(default_factory=list)
    suggestions: List[str] = Field(default_factory=list)
    provider: str = "groq"
    requires_confirmation: bool = False
