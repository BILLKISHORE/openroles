"""Settings read from environment variables.

For local runs the repo root's .env.example supplies defaults and .env overrides them.
A deployed container has neither file and must set every variable.
"""

from functools import lru_cache
from pathlib import Path
from urllib.parse import urlsplit

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

REPO_ROOT = Path(__file__).resolve().parents[3]
ASYNC_DRIVER_PREFIX = "postgresql+asyncpg://"
COMPANY_SLUGS = ("northwind", "kestrel", "brightline")


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(REPO_ROOT / ".env.example", REPO_ROOT / ".env"),
        extra="ignore",
    )

    database_url: str
    origin_scout: str
    origin_northwind: str
    origin_kestrel: str
    origin_brightline: str

    @field_validator("database_url")
    @classmethod
    def require_async_driver(cls, value: str) -> str:
        if not value.startswith(ASYNC_DRIVER_PREFIX):
            raise ValueError(f"DATABASE_URL must start with {ASYNC_DRIVER_PREFIX}")
        return value

    @field_validator("origin_scout", "origin_northwind", "origin_kestrel", "origin_brightline")
    @classmethod
    def require_origin(cls, value: str) -> str:
        parts = urlsplit(value)
        is_origin = (
            parts.scheme in ("http", "https")
            and parts.netloc
            and not (parts.path or parts.query or parts.fragment)
        )
        if not is_origin:
            raise ValueError(f'"{value}" must be an origin: scheme, host and port only')
        return value

    @property
    def allowed_origins(self) -> list[str]:
        """The only browser origins the API answers with CORS headers."""
        return [self.origin_scout, *self.company_origins.values()]

    @property
    def company_origins(self) -> dict[str, str]:
        return {slug: getattr(self, f"origin_{slug}") for slug in COMPANY_SLUGS}


@lru_cache
def get_settings() -> Settings:
    return Settings()
