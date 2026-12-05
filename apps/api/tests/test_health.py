import httpx
import pytest

from app.config import Settings
from app.main import create_app, database_is_up

SETTINGS = Settings(
    _env_file=None,
    database_url="postgresql+asyncpg://user:pass@localhost:5433/db",
    origin_scout="https://scout.example",
    origin_northwind="https://northwind.example",
    origin_kestrel="https://kestrel.example",
    origin_brightline="https://brightline.example",
)


async def database_up() -> bool:
    return True


async def database_down() -> bool:
    return False


@pytest.fixture
def app():
    return create_app(SETTINGS)


def client_for(app) -> httpx.AsyncClient:
    return httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test")


async def test_health_reports_ok_when_the_database_answers(app):
    app.dependency_overrides[database_is_up] = database_up

    async with client_for(app) as client:
        response = await client.get("/health")

    assert response.status_code == 200
    assert response.json() == {
        "success": True,
        "data": {"status": "ok", "database": "up"},
        "error": None,
    }


async def test_health_returns_503_when_the_database_is_down(app):
    app.dependency_overrides[database_is_up] = database_down

    async with client_for(app) as client:
        response = await client.get("/health")

    assert response.status_code == 503
    assert response.json() == {
        "success": False,
        "data": {"status": "degraded", "database": "down"},
        "error": "The database is not reachable.",
    }


async def test_cors_allows_a_site_origin(app):
    app.dependency_overrides[database_is_up] = database_up

    async with client_for(app) as client:
        response = await client.get("/health", headers={"Origin": "https://kestrel.example"})

    assert response.headers["access-control-allow-origin"] == "https://kestrel.example"


async def test_cors_does_not_allow_an_unknown_origin(app):
    app.dependency_overrides[database_is_up] = database_up

    async with client_for(app) as client:
        response = await client.get("/health", headers={"Origin": "https://evil.example"})

    assert "access-control-allow-origin" not in response.headers
