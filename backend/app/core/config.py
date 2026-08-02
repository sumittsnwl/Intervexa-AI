import os
from typing import Optional
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )

    # Server Configuration
    ENV: str = Field(default="development")
    HOST: str = Field(default="0.0.0.0")
    PORT: int = Field(default=8000)

    # Security: mock/sandbox auth bypass must be EXPLICITLY enabled.
    # It is never inferred from ENV alone, so a deployment that forgets to
    # set ENV=production does NOT accidentally leave a login bypass open.
    ALLOW_MOCK_AUTH: bool = Field(
        default=False,
        description="Explicit opt-in for the mock-token auth bypass used in local sandbox testing. Must never be true in production."
    )

    # Security: fail loudly instead of silently swapping in an in-memory
    # mock database when MongoDB is unreachable. Only meant for local dev.
    ALLOW_MOCK_DB: bool = Field(
        default=False,
        description="Explicit opt-in to fall back to an in-memory mock database if MongoDB Atlas cannot be reached."
    )

    # MongoDB Atlas Configuration
    MONGODB_URL: str = Field(
        default="mongodb://localhost:27017",
        description="MongoDB connection URI"
    )
    DATABASE_NAME: str = Field(
        default="intervexa_db",
        description="MongoDB Database name"
    )

    # Firebase Admin SDK Configuration
    FIREBASE_PROJECT_ID: str = Field(
        default="",
        description="Firebase project ID for verifying tokens"
    )
    FIREBASE_CREDENTIALS_PATH: Optional[str] = Field(
        default=None,
        description="Path to firebase-credentials.json file"
    )
    FIREBASE_CREDENTIALS_JSON: Optional[str] = Field(
        default=None,
        description="Raw JSON content of the Firebase service account key, for platforms (Render/Railway/etc.) where storing a file isn't convenient. Takes precedence over FIREBASE_CREDENTIALS_PATH."
    )

    # Gemini AI Configuration
    GEMINI_API_KEY: str = Field(
        default="",
        description="Google Gemini API Key"
    )

    # Admin Settings
    ADMIN_EMAILS: str = Field(
        default="sumittoshniwal08@gmail.com",
        description="Comma-separated list of admin email addresses"
    )

    @property
    def ENVIRONMENT(self) -> str:
        return self.ENV

    @property
    def is_development(self) -> bool:
        return self.ENV.lower() == "development"

# Instantiate settings
settings = Settings()
