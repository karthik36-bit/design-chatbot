"""Project CRUD routes."""

from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Request, status

from schemas.project import (
    ProjectCreate,
    ProjectListResponse,
    ProjectResponse,
    ProjectUpdate,
)
from services.supabase_service import (
    create_project,
    delete_project,
    get_project,
    list_projects,
    update_project,
)
from utils.rate_limit import rate_limiter
from utils.security import AuthenticatedUser, get_current_user

router = APIRouter(prefix="/projects", tags=["Projects"])


@router.get("", response_model=ProjectListResponse)
async def get_all_projects(
    request: Request,
    search: Optional[str] = Query(default=None),
    user: AuthenticatedUser = Depends(get_current_user),
) -> ProjectListResponse:
    rate_limiter.check(request)
    items = await list_projects(user.id, search=search)
    return ProjectListResponse(
        projects=[ProjectResponse(**p) for p in items],
        total=len(items),
    )


@router.post("", response_model=ProjectResponse, status_code=status.HTTP_201_CREATED)
async def create_new_project(
    request: Request,
    payload: ProjectCreate,
    user: AuthenticatedUser = Depends(get_current_user),
) -> ProjectResponse:
    rate_limiter.check(request)
    created = await create_project(user.id, payload.model_dump())
    return ProjectResponse(**created)


@router.get("/{project_id}", response_model=ProjectResponse)
async def get_single_project(
    project_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
) -> ProjectResponse:
    proj = await get_project(user.id, project_id)
    if not proj:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
    return ProjectResponse(**proj)


@router.put("/{project_id}", response_model=ProjectResponse)
async def update_existing_project(
    project_id: str,
    payload: ProjectUpdate,
    user: AuthenticatedUser = Depends(get_current_user),
) -> ProjectResponse:
    updated = await update_project(user.id, project_id, payload.model_dump())
    if not updated:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
    return ProjectResponse(**updated)


@router.delete("/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_existing_project(
    project_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
) -> None:
    deleted = await delete_project(user.id, project_id)
    if not deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
