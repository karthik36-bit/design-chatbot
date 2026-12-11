"""Authentication, JWT verification, and upload sanitization helpers."""

from pathlib import Path
import re
from typing import Optional

import jwt
from fastapi import Header, HTTPException, status

from config import get_settings

DEMO_USER_ID = "00000000-0000-4000-8000-000000000001"
DEMO_USER_EMAIL = "designer@designai.studio"


class AuthenticatedUser:
    """Represents the authenticated user extracted from JWT or local demo session."""

    def __init__(self, user_id: str, email: str, is_demo: bool = False) -> None:
        self.id = user_id
        self.email = email
        self.is_demo = is_demo


def sanitize_filename(filename: str) -> str:
    """Strip unsafe path segments and non-alphanumeric characters from uploaded names."""
    name = Path(filename).name
    cleaned = re.sub(r"[^a-zA-Z0-9._-]", "_", name)
    return cleaned[:100] or "asset.png"


def decode_supabase_jwt(token: str) -> Optional[AuthenticatedUser]:
    """Decode and verify a Supabase JWT when configured."""
    settings = get_settings()
    if token.startswith("demo-token:"):
        parts = token.split(":", 2)
        user_id = parts[1] if len(parts) > 1 and parts[1] else DEMO_USER_ID
        email = parts[2] if len(parts) > 2 and parts[2] else DEMO_USER_EMAIL
        return AuthenticatedUser(user_id=user_id, email=email, is_demo=True)

    if settings.supabase_jwt_secret:
        try:
            payload = jwt.decode(
                token,
                settings.supabase_jwt_secret,
                algorithms=["HS256"],
                options={"verify_aud": False},
            )
            sub = str(payload.get("sub") or "")
            email = str(payload.get("email") or DEMO_USER_EMAIL)
            if sub:
                return AuthenticatedUser(user_id=sub, email=email, is_demo=False)
        except jwt.PyJWTError as exc:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail=f"Invalid authentication token: {exc}",
            ) from exc

    return None


async def get_current_user(
    authorization: Optional[str] = Header(default=None),
    x_demo_user: Optional[str] = Header(default=None),
) -> AuthenticatedUser:
    """Resolve authenticated user from Authorization Bearer token or local workspace session."""
    settings = get_settings()
    if authorization and authorization.lower().startswith("bearer "):
        token = authorization.split(" ", 1)[1].strip()
        user = decode_supabase_jwt(token)
        if user:
            return user

        if settings.has_supabase:
            # Verify via Supabase Auth endpoint if JWT secret is not set locally
            try:
                from services.supabase_service import get_supabase_client

                client = get_supabase_client()
                if client is not None:
                    res = client.auth.get_user(token)
                    if res and res.user:
                        return AuthenticatedUser(
                            user_id=str(res.user.id),
                            email=str(res.user.email or DEMO_USER_EMAIL),
                            is_demo=False,
                        )
            except Exception as exc:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Could not validate Supabase session token.",
                ) from exc

    if x_demo_user:
        return AuthenticatedUser(
            user_id=DEMO_USER_ID,
            email=x_demo_user,
            is_demo=True,
        )

    # Allow seamless local development when Supabase is not configured
    if not settings.has_supabase:
        return AuthenticatedUser(
            user_id=DEMO_USER_ID,
            email=DEMO_USER_EMAIL,
            is_demo=True,
        )

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Authentication required.",
    )
