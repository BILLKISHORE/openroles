import pytest

from app.config import Settings

BASE = {
    "database_url": "postgresql+asyncpg://user:pass@localhost:5433/db",
    "origin_scout": "https://scout.example",
    "origin_northwind": "https://northwind.example",
    "origin_kestrel": "https://kestrel.example",
    "origin_brightline": "https://brightline.example",
}


def test_a_key_without_a_real_salt_is_refused_at_startup():
    with pytest.raises(ValueError, match="IP_HASH_SALT must be at least 16 characters"):
        Settings(_env_file=None, **BASE, anthropic_api_key="sk-test", ip_hash_salt="short")


def test_a_key_with_a_long_salt_is_accepted():
    settings = Settings(_env_file=None, **BASE, anthropic_api_key="sk-test", ip_hash_salt="a" * 16)

    assert settings.ip_hash_salt.get_secret_value() == "a" * 16


def test_no_key_needs_no_salt():
    settings = Settings(_env_file=None, **BASE)

    assert settings.anthropic_api_key is None
