"""Error envelopes that need no database: the session is a stub."""

import httpx
import pytest
from sqlalchemy.exc import OperationalError

from app.db.session import get_session
from app.main import create_app
from tests.careers_support import NORTHWIND, SETTINGS


class FailingSession:
    async def scalar(self, *_: object, **__: object) -> None:
        raise OperationalError("SELECT secret", {"email": "ada@example.com"}, OSError("down"))


@pytest.fixture
async def client():
    app = create_app(SETTINGS)

    async def failing_session():
        yield FailingSession()

    app.dependency_overrides[get_session] = failing_session
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        yield client


async def test_database_failure_returns_503_envelope_with_cors(client):
    response = await client.get("/api/companies/northwind", headers=NORTHWIND)

    assert response.status_code == 503
    assert response.json() == {
        "success": False,
        "data": None,
        "error": "The service is temporarily unavailable. Please try again.",
    }
    assert response.headers["access-control-allow-origin"] == "https://northwind.example"


async def test_database_failure_does_not_leak_statement_or_parameters(client, caplog):
    response = await client.get("/api/companies/northwind")

    assert "secret" not in response.text
    assert "ada@example.com" not in caplog.text
    assert "OperationalError" in caplog.text


async def test_unknown_path_returns_404_envelope(client):
    response = await client.get("/api/nothing-here", headers=NORTHWIND)

    assert response.status_code == 404
    assert response.json() == {"success": False, "data": None, "error": "Not Found."}
    assert response.headers["access-control-allow-origin"] == "https://northwind.example"
