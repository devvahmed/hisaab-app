import os
from dotenv import load_dotenv
from pydantic import BaseModel

load_dotenv()


def _normalize_db_url(raw: str) -> str:
    """Ensure PostgreSQL URLs use the psycopg3 driver for SQLAlchemy 2."""
    url = raw.strip()
    if url.startswith("postgres://"):
        return "postgresql+psycopg://" + url[len("postgres://") :]
    if url.startswith("postgresql://"):
        return "postgresql+psycopg://" + url[len("postgresql://") :]
    return url


class Settings(BaseModel):
    PROJECT_NAME: str = "Sbortix Voice Ledger API"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api/v1"

    # Database (PRD Section 10/11: Managed PostgreSQL / Supabase)
    DATABASE_URL: str = _normalize_db_url(
        os.getenv(
            "DATABASE_URL",
            "postgresql+psycopg://postgres:postgres@localhost:5432/sbortix",
        )
    )

    # JWT Settings (PRD Section 12, SEC-01)
    SECRET_KEY: str = os.getenv("JWT_SECRET", "sbortix-super-secret-jwt-key-change-in-prod-2026")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15  # 15 minutes as per SEC-01
    REFRESH_TOKEN_EXPIRE_DAYS: int = 30    # 30 days as per SEC-01 & US-01

    # Security & Rate Limiting (SEC-01)
    MAX_OTP_ATTEMPTS_PER_HOUR: int = 5

    # Development & Testing OTP Settings
    DEV_FIXED_OTP: bool = os.getenv("DEV_FIXED_OTP", "true").lower() == "true"
    DEV_MODE: bool = DEV_FIXED_OTP
    FIXED_DEV_OTP: str = os.getenv("DEV_FIXED_OTP_VALUE", "1234")
    OTP_EXPIRE_MINUTES: int = 5

    # AI Service Layer (PRD Section 8)
    AI_PROVIDER: str = os.getenv("AI_PROVIDER", "auto").lower()
    GROQ_API_KEY: str = os.getenv("GROQ_API_KEY", "")
    GROQ_STT_MODEL: str = os.getenv("GROQ_STT_MODEL", "whisper-large-v3-turbo")
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
    GEMINI_PARSER_MODEL: str = os.getenv("GEMINI_PARSER_MODEL", "gemini-2.5-flash")
    DAILY_VOICE_CAP_PER_SHOP: int = int(os.getenv("DAILY_VOICE_CAP_PER_SHOP", "200"))


settings = Settings()
