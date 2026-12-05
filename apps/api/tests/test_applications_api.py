"""Integration tests for submitting applications. They need the Postgres from docker-compose.yml."""

import re
import uuid

import pytest
from sqlalchemy import select, update

from app.db.models import Application, Role
from tests.careers_support import NORTHWIND, application_body

pytestmark = pytest.mark.integration


async def test_application_happy_path_returns_201_receipt(client, seeded_session):
    body = application_body()

    response = await client.post(
        "/api/companies/northwind/applications", json=body, headers=NORTHWIND
    )

    data = response.json()["data"]
    assert response.status_code == 201
    assert re.fullmatch(r"NW-\d{6}", data["reference"])
    assert set(data) == {
        "reference",
        "role_slug",
        "role_title",
        "company",
        "created_at",
        "duplicate",
    }
    assert data["role_slug"] == "senior-frontend-engineer"
    assert data["role_title"] == "Senior Frontend Engineer"
    assert data["company"] == "Northwind Labs"
    assert data["duplicate"] is False
    stored = await seeded_session.scalar(
        select(Application).where(Application.request_id == uuid.UUID(body["request_id"]))
    )
    assert stored.shared_fields == {"skills": ["React"], "years": 6, "location": "Lisbon"}


async def test_receipt_never_contains_name_or_email(client):
    response = await client.post(
        "/api/companies/northwind/applications", json=application_body(), headers=NORTHWIND
    )

    assert "Ada Example" not in response.text
    assert "ada@example.com" not in response.text


async def test_duplicate_request_id_returns_original_receipt(client):
    body = application_body()
    url = "/api/companies/northwind/applications"
    first = await client.post(url, json=body, headers=NORTHWIND)

    second = await client.post(url, json=body, headers=NORTHWIND)

    assert first.status_code == 201
    assert second.status_code == 200
    assert second.json()["data"] == {**first.json()["data"], "duplicate": True}


async def test_same_request_id_for_another_role_returns_409(client):
    body = application_body()
    url = "/api/companies/northwind/applications"
    await client.post(url, json=body, headers=NORTHWIND)

    response = await client.post(
        url, json={**body, "role_slug": "frontend-engineer"}, headers=NORTHWIND
    )

    assert response.status_code == 409
    assert response.json()["success"] is False


@pytest.mark.parametrize(
    "headers",
    [{}, {"Origin": "https://kestrel.example"}, {"Origin": "https://evil.example"}],
)
async def test_wrong_or_missing_origin_returns_403(client, headers):
    response = await client.post(
        "/api/companies/northwind/applications", json=application_body(), headers=headers
    )

    assert response.status_code == 403
    assert response.json()["error"] == "Applications must be sent from the company's careers site."


@pytest.mark.parametrize("email", ["not-an-email", "a@b", "a b@example.com", "x" * 250 + "@e.co"])
async def test_invalid_email_returns_422(client, email):
    response = await client.post(
        "/api/companies/northwind/applications",
        json=application_body(candidate_email=email),
        headers=NORTHWIND,
    )

    assert response.status_code == 422
    assert "candidate_email" in response.json()["error"]


async def test_unknown_shared_field_returns_422(client):
    body = application_body(shared_fields={"phone": "555"})

    response = await client.post(
        "/api/companies/northwind/applications", json=body, headers=NORTHWIND
    )

    assert response.status_code == 422
    assert "phone" in response.json()["error"]


async def test_application_to_missing_role_returns_404(client):
    response = await client.post(
        "/api/companies/northwind/applications",
        json=application_body(role_slug="astronaut"),
        headers=NORTHWIND,
    )

    assert response.status_code == 404


async def test_application_to_closed_role_returns_409(client, seeded_session):
    await seeded_session.execute(
        update(Role).where(Role.slug == "product-designer").values(status="closed")
    )

    response = await client.post(
        "/api/companies/northwind/applications",
        json=application_body(role_slug="product-designer"),
        headers=NORTHWIND,
    )

    assert response.status_code == 409
    assert response.json()["error"] == "This role is no longer open."


async def test_reference_prefix_follows_the_company(client):
    response = await client.post(
        "/api/companies/brightline/applications",
        json=application_body(role_slug="platform-engineer"),
        headers={"Origin": "https://brightline.example"},
    )

    assert response.json()["data"]["reference"].startswith("BF-")
