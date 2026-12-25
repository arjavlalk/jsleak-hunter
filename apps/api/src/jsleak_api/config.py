"""Configuration for the JSLeak Hunter FastAPI backend."""

from __future__ import annotations

import os
from dataclasses import dataclass, field


def _parse_origins(raw: str) -> list[str]:
    return [origin.strip() for origin in raw.split(",") if origin.strip()]


def _normalize_database_url(raw: str) -> str:
    if raw.startswith("postgres://"):
        return raw.replace("postgres://", "postgresql+asyncpg://", 1)
    if raw.startswith("postgresql://"):
        return raw.replace("postgresql://", "postgresql+asyncpg://", 1)
    return raw


@dataclass(frozen=True, slots=True)
class Settings:
    """Runtime settings loaded from environment variables."""

    database_url: str = field(
        default_factory=lambda: _normalize_database_url(
            os.getenv("JSLEAK_DATABASE_URL", "sqlite+aiosqlite:///./jsleak.db")
        )
    )
    cors_origins: list[str] = field(
        default_factory=lambda: _parse_origins(
            os.getenv("JSLEAK_CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000")
        )
    )
    max_upload_bytes: int = field(
        default_factory=lambda: int(os.getenv("JSLEAK_MAX_UPLOAD_BYTES", str(10 * 1024 * 1024)))
    )
    max_file_bytes: int = field(
        default_factory=lambda: int(os.getenv("JSLEAK_MAX_FILE_BYTES", str(5 * 1024 * 1024)))
    )
    max_files_per_scan: int = field(
        default_factory=lambda: int(os.getenv("JSLEAK_MAX_FILES_PER_SCAN", "50"))
    )
    api_key: str = field(default_factory=lambda: os.getenv("JSLEAK_API_KEY", ""))


def get_settings() -> Settings:
    return Settings()
