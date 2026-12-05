import pytest

from app.config import Settings

ORIGINS = {
    "ORIGIN_SCOUT": "https://scout.example",
    "ORIGIN_NORTHWIND": "https://northwind.example",
    "ORIGIN_KESTREL": "https://kestrel.example",
    "ORIGIN_BRIGHTLINE": "https://brightline.example",
}
DATABASE_URL = "postgresql+asyncpg://user:pass@localhost:5433/db"


def make_settings(**overrides: str) -> Settings:
    values = {"DATABASE_URL": DATABASE_URL, **ORIGINS, **overrides}
    return Settings(_env_file=None, **{key.lower(): value for key, value in values.items()})


def test_allowed_origins_lists_the_four_sites_in_order():
    settings = make_settings()

    assert settings.allowed_origins == list(ORIGINS.values())


def test_company_origins_maps_each_company_slug_to_its_origin():
    settings = make_settings()

    assert settings.company_origins == {
        "northwind": "https://northwind.example",
        "kestrel": "https://kestrel.example",
        "brightline": "https://brightline.example",
    }


def test_rejects_an_origin_with_a_path():
    with pytest.raises(ValueError, match="must be an origin"):
        make_settings(ORIGIN_SCOUT="https://scout.example/app")


def test_rejects_a_database_url_without_the_asyncpg_driver():
    with pytest.raises(ValueError, match=r"postgresql\+asyncpg"):
        make_settings(DATABASE_URL="postgresql://user:pass@localhost/db")
