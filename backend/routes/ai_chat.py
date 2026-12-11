"""AI Copilot chat and structured canvas command routes."""

import asyncio
import json
from typing import AsyncGenerator

from fastapi import APIRouter, Depends, Request
from fastapi.responses import StreamingResponse

from schemas.ai import AIChatRequest, AIChatResponse
from services.groq_service import generate_design_response
from services.supabase_service import list_chat_history, save_chat_entry
from utils.rate_limit import rate_limiter
from utils.security import AuthenticatedUser, get_current_user

router = APIRouter(prefix="/ai", tags=["AI Design Assistant"])


@router.post("/chat", response_model=AIChatResponse)
async def chat_with_design_ai(
    request: Request,
    payload: AIChatRequest,
    user: AuthenticatedUser = Depends(get_current_user),
) -> AIChatResponse:
    rate_limiter.check(request)
    response = await generate_design_response(payload)
    if payload.project_id:
        await save_chat_entry(user.id, payload.project_id, "user", payload.prompt)
        await save_chat_entry(user.id, payload.project_id, "assistant", response.message)
    return response


@router.post("/chat/stream")
async def stream_design_ai(
    request: Request,
    payload: AIChatRequest,
    user: AuthenticatedUser = Depends(get_current_user),
) -> StreamingResponse:
    """SSE endpoint streaming assistant text tokens followed by validated canvas actions."""
    rate_limiter.check(request)
    response = await generate_design_response(payload)

    if payload.project_id:
        await save_chat_entry(user.id, payload.project_id, "user", payload.prompt)
        await save_chat_entry(user.id, payload.project_id, "assistant", response.message)

    async def event_generator() -> AsyncGenerator[str, None]:
        words = response.message.split(" ")
        for idx, word in enumerate(words):
            chunk = word if idx == 0 else f" {word}"
            yield f"data: {json.dumps({'type': 'token', 'content': chunk})}\n\n"
            await asyncio.sleep(0.015)
        yield f"data: {json.dumps({'type': 'result', 'payload': response.model_dump()})}\n\n"
        yield "data: [DONE]\n\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")


@router.get("/history/{project_id}")
async def get_project_chat_history(
    project_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
) -> dict:
    entries = await list_chat_history(user.id, project_id)
    return {"messages": entries}
