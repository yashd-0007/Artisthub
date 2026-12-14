import os
from typing import List, Optional
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    PROJECT_NAME: str = "ArtistHub"
    API_V1_STR: str = "/api/v1"
    APP_ENV: str = os.getenv("APP_ENV", "development")
    FRONTEND_URL: str = os.getenv("FRONTEND_URL", "http://localhost:3000")

    # Database
    MONGODB_URL: str = os.getenv("MONGODB_URL", "mongodb://127.0.0.1:27017")
    DATABASE_NAME: str = os.getenv("DATABASE_NAME", "artisthub_db")

    # Security
    JWT_SECRET: str = os.getenv("JWT_SECRET", "cinematic-artisthub-secret-key-pune-mumbai-2026-supersecure")
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days

    # Cloudinary
    CLOUDINARY_CLOUD_NAME: Optional[str] = os.getenv("CLOUDINARY_CLOUD_NAME", "")
    CLOUDINARY_API_KEY: Optional[str] = os.getenv("CLOUDINARY_API_KEY", "")
    CLOUDINARY_API_SECRET: Optional[str] = os.getenv("CLOUDINARY_API_SECRET", "")

    # Copilot LLM Provider ("mock", "gemini", "openai")
    COPILOT_LLM_PROVIDER: str = os.getenv("COPILOT_LLM_PROVIDER", "mock")
    GEMINI_API_KEY: Optional[str] = os.getenv("GEMINI_API_KEY", "")
    OPENAI_API_KEY: Optional[str] = os.getenv("OPENAI_API_KEY", "")

    # Payment Mode & Razorpay Gateway
    # PAYMENT_MODE: "mock" | "razorpay_test" | "razorpay_live"
    PAYMENT_MODE: str = os.getenv("PAYMENT_MODE", "mock")
    RAZORPAY_KEY_ID: str = os.getenv("RAZORPAY_KEY_ID", "rzp_test_artisthub_demo")
    RAZORPAY_KEY_SECRET: str = os.getenv("RAZORPAY_KEY_SECRET", "mock_secret_key_12345")
    RAZORPAY_WEBHOOK_SECRET: str = os.getenv("RAZORPAY_WEBHOOK_SECRET", "mock_webhook_secret_67890")
    GST_PERCENTAGE: float = 18.0
    PRICES_INCLUDE_GST: bool = False

    # SMTP Email Settings (falls back to /dev-outbox if EMAIL_HOST is blank)
    EMAIL_HOST: Optional[str] = os.getenv("EMAIL_HOST", "")
    EMAIL_PORT: int = int(os.getenv("EMAIL_PORT", "587") or 587)
    EMAIL_USER: Optional[str] = os.getenv("EMAIL_USER", "")
    EMAIL_PASS: Optional[str] = os.getenv("EMAIL_PASS", "")
    EMAIL_FROM: str = os.getenv("EMAIL_FROM", "ArtistHub <no-reply@artisthub.in>")
    DEV_OUTBOX_DIR: str = os.getenv(
        "DEV_OUTBOX_DIR",
        os.path.abspath(os.path.join(os.path.dirname(__file__), "../../dev-outbox")),
    )

    # CORS
    BACKEND_CORS_ORIGINS: List[str] = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "*",
    ]

    model_config = SettingsConfigDict(
        case_sensitive=True,
        env_file=".env",
        extra="ignore",
    )


settings = Settings()
