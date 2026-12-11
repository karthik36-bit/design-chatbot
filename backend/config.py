"""Application configuration and environment variable validation."""

from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent
ROOT_DIR = BASE_DIR.parent


class Settings(BaseSettings):
    """Centralized backend settings loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=(str(ROOT_DIR / ".env"), str(BASE_DIR / ".env")),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "DesignAI Studio API"
    app_version: str = "1.0.0"
    app_env: str = Field(default="development", alias="APP_ENV")
    app_port: int = Field(default=8000, alias="APP_PORT")
    cors_origins_raw: str = Field(
        default="http://localhost:3000,http://127.0.0.1:3000",
        alias="CORS_ORIGINS",
    )

    # Groq LLM Configuration
    groq_api_key: str = Field(default="", alias="GROQ_API_KEY")
    groq_model: str = Field(default="openai/gpt-oss-120b", alias="GROQ_MODEL")

    # Separate Image Generation Configuration
    image_gen_provider: str = Field(default="huggingface", alias="IMAGE_GEN_PROVIDER")
    image_gen_api_key: str = Field(default="", alias="IMAGE_GEN_API_KEY")
    image_gen_model: str = Field(
        default="black-forest-labs/FLUX.1-schnell", alias="IMAGE_GEN_MODEL"
    )

    # Supabase Configuration
    supabase_url: str = Field(default="", alias="SUPABASE_URL")
    supabase_anon_key: str = Field(default="", alias="SUPABASE_ANON_KEY")
    supabase_service_role_key: str = Field(
        default="", alias="SUPABASE_SERVICE_ROLE_KEY"
    )
    supabase_jwt_secret: str = Field(default="", alias="SUPABASE_JWT_SECRET")
    supabase_storage_bucket: str = Field(
        default="design-assets", alias="SUPABASE_STORAGE_BUCKET"
    )

    # Upload Security Limits
    max_upload_bytes: int = 10 * 1024 * 1024  # 10 MB
    allowed_image_mime_types: tuple[str, ...] = (
        "image/png",
        "image/jpeg",
        "image/webp",
        "image/svg+xml",
    )
    rate_limit_requests_per_minute: int = 60

    @property
    def cors_origins(self) -> List[str]:
        return [o.strip() for o in self.cors_origins_raw.split(",") if o.strip()]

    @property
    def has_groq(self) -> bool:
        return bool(
            self.groq_api_key
            and not self.groq_api_key.startswith("your-")
        )

    @property
    def has_supabase(self) -> bool:
        return bool(
            self.supabase_url
            and self.supabase_anon_key
            and not self.supabase_url.startswith("https://your-")
            and not self.supabase_anon_key.startswith("your-")
        )

    @property
    def has_image_gen_key(self) -> bool:
        return bool(
            self.image_gen_api_key
            and not self.image_gen_api_key.startswith("your-")
        )


@lru_cache
def get_settings() -> Settings:
    return Settings()
