"""Authentication endpoints bridging Supabase Auth and local studio sessions."""

from fastapi import APIRouter, Depends, HTTPException, status

from config import get_settings
from schemas.auth import AuthCredentials, AuthSessionResponse
from services.supabase_service import get_supabase_client
from utils.security import AuthenticatedUser, DEMO_USER_ID, get_current_user

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/login", response_model=AuthSessionResponse)
async def login(creds: AuthCredentials) -> AuthSessionResponse:
    settings = get_settings()
    client = get_supabase_client()
    if settings.has_supabase and client is not None:
        try:
            res = client.auth.sign_in_with_password(
                {"email": creds.email, "password": creds.password}
            )
            if res.session and res.user:
                return AuthSessionResponse(
                    access_token=res.session.access_token,
                    user_id=str(res.user.id),
                    email=str(res.user.email or creds.email),
                    mode="supabase",
                )
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail=f"Supabase sign-in failed: {exc}",
            ) from exc

    # Local demo session token when Supabase is not configured
    return AuthSessionResponse(
        access_token=f"demo-token:{DEMO_USER_ID}:{creds.email}",
        user_id=DEMO_USER_ID,
        email=creds.email,
        mode="demo",
    )


@router.post("/signup", response_model=AuthSessionResponse)
async def signup(creds: AuthCredentials) -> AuthSessionResponse:
    settings = get_settings()
    client = get_supabase_client()
    if settings.has_supabase and client is not None:
        try:
            res = client.auth.sign_up(
                {"email": creds.email, "password": creds.password}
            )
            if res.user:
                token = res.session.access_token if res.session else f"demo-token:{res.user.id}:{creds.email}"
                return AuthSessionResponse(
                    access_token=token,
                    user_id=str(res.user.id),
                    email=str(res.user.email or creds.email),
                    mode="supabase",
                )
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Supabase signup failed: {exc}",
            ) from exc

    return AuthSessionResponse(
        access_token=f"demo-token:{DEMO_USER_ID}:{creds.email}",
        user_id=DEMO_USER_ID,
        email=creds.email,
        mode="demo",
    )


@router.get("/me")
async def me(user: AuthenticatedUser = Depends(get_current_user)) -> dict:
    return {
        "id": user.id,
        "email": user.email,
        "mode": "demo" if user.is_demo else "supabase",
    }
