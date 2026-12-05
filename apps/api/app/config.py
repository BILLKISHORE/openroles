"""Settings read from environment variables.

For local runs the repo root's .env.example supplies defaults and .env overrides them.
A deployed container has neither file and must set every variable.
"""

from functools import lru_cache
from pathlib import Path
from typing import Literal
from urllib.parse import urlsplit

from pydantic import Field, SecretStr, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

REPO_ROOT = Path(__file__).resolve().parents[3]
ASYNC_DRIVER_PREFIX = "postgresql+asyncpg://"
MIN_SALT_LENGTH = 16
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

    # The LLM proxy the sites pay for. Without a key the API still starts and the proxy says so.
    anthropic_api_key: SecretStr | None = None
    anthropic_model: str = "claude-opus-5-5"
    anthropic_effort: Literal["low", "medium", "high", "xhigh", "max"] = "low"
    llm_max_tokens: int = Field(default=4096, gt=0)
    published_model_names: str = "alibaba/qwen3.8-flash"
    llm_rate_limit_per_minute: int = Field(default=20, gt=0)
    trusted_proxy_hops: int = Field(default=0, ge=0)
    daily_token_budget: int = Field(default=2_000_000, ge=0)
    ip_hash_salt: SecretStr = SecretStr("")
    llm_max_request_bytes: int = Field(default=262_144, gt=0)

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

    @model_validator(mode="after")
    def require_salt_with_key(self) -> "Settings":
        """The usage ledger stores a keyed hash of each IP, so the proxy needs a real salt."""
        has_key = bool(self.anthropic_api_key and self.anthropic_api_key.get_secret_value().strip())
        if has_key and len(self.ip_hash_salt.get_secret_value()) < MIN_SALT_LENGTH:
            raise ValueError(
                f"IP_HASH_SALT must be at least {MIN_SALT_LENGTH} characters when "
                "ANTHROPIC_API_KEY is set"
            )
        return self

    @property
    def allowed_origins(self) -> list[str]:
        """The only browser origins the API answers with CORS headers."""
        return [self.origin_scout, *self.company_origins.values()]

    @property
    def company_origins(self) -> dict[str, str]:
        return {slug: getattr(self, f"origin_{slug}") for slug in COMPANY_SLUGS}

    @property
    def anthropic_key(self) -> str | None:
        """The key, or None when it is missing or blank."""
        if self.anthropic_api_key is None:
            return None
        return self.anthropic_api_key.get_secret_value().strip() or None

    @property
    def published_models(self) -> list[str]:
        """The model names the agent network files publish."""
        return [name.strip() for name in self.published_model_names.split(",") if name.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
