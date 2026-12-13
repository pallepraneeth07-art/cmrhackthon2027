from functools import lru_cache
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables (never exposed to frontend)."""

    app_env: str = "development"
    app_host: str = "0.0.0.0"
    app_port: int = 8000
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    jwt_secret_key: str = "dev-only-change-in-production-greenmind-secret-key"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 1440

    esp32_device_api_key: str = "replace-with-esp32-device-secret-key"
    device_heartbeat_timeout_seconds: int = 45

    supabase_url: str = ""
    supabase_service_role_key: str = ""
    supabase_anon_key: str = ""

    ai_provider: str = "none"  # openai | gemini | none
    openai_api_key: str = ""
    openai_model: str = "gpt-4o-mini"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3-flash-preview"

    # SMTP Email Delivery for Password Reset OTP / Links (Backend Only)
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_from_email: str = "no-reply@greenmind-ai.agri"
    smtp_use_tls: bool = True
    password_reset_otp_expire_minutes: int = 15
    frontend_base_url: str = "http://localhost:5173"

    irrigation_max_runtime_seconds: int = 180
    irrigation_cooldown_seconds: int = 300
    irrigation_min_water_level_pct: float = 15.0

    sqlite_db_path: str = "greenmind_local.db"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> List[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def supabase_enabled(self) -> bool:
        return bool(self.supabase_url.strip() and self.supabase_service_role_key.strip())

    @property
    def ai_configured(self) -> bool:
        provider = self.ai_provider.strip().lower()
        if provider == "openai":
            return bool(self.openai_api_key.strip())
        if provider == "gemini":
            return bool(self.gemini_api_key.strip())
        return False

    @property
    def smtp_configured(self) -> bool:
        return bool(self.smtp_host.strip() and self.smtp_user.strip() and self.smtp_password.strip())


@lru_cache
def get_settings() -> Settings:
    return Settings()
