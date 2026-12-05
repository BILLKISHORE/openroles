"""Integration tests for companies, roles and fit-check. They need the docker-compose Postgres."""

import httpx
import pytest
from sqlalchemy import update

from app.db.models import Role
from tests.careers_support import NORTHWIND, application_body

pytestmark = pytest.mark.integration


def slugs(response: httpx.Response) -> list[str]:
    return [role["slug"] for role in response.json()["data"]]


# Companies


async def test_company_returns_facts_and_open_role_count(client):
    response = await client.get("/api/companies/northwind")

    assert response.status_code == 200
    assert response.json() == {
        "success": True,
        "data": {
            "slug": "northwind",
            "name": "Northwind Labs",
            "tagline": "Developer tools for teams that ship every day.",
            "origin": "https://northwind.example",
            "visa_sponsor": True,
            "remote_policy": "Remote first. Most roles are open worldwide within UTC-8 to UTC+6.",
            "open_role_count": 8,
        },
        "error": None,
    }


@pytest.mark.parametrize(
    ("method", "path"),
    [
        ("GET", "/api/companies/nope"),
        ("GET", "/api/companies/nope/roles"),
        ("GET", "/api/companies/nope/roles/senior-frontend-engineer"),
    ],
)
async def test_unknown_company_returns_404_envelope(client, method, path):
    response = await client.request(method, path)

    assert response.status_code == 404
    assert response.json() == {"success": False, "data": None, "error": "Company not found."}


async def test_unknown_company_fit_check_returns_404(client):
    body = {"skills": ["React"], "years": 1, "location": "", "needs_visa": False}

    response = await client.post("/api/companies/nope/fit-check", json=body)

    assert response.status_code == 404
    assert response.json()["error"] == "Company not found."


async def test_unknown_company_application_returns_404(client):
    response = await client.post(
        "/api/companies/nope/applications", json=application_body(), headers=NORTHWIND
    )

    assert response.status_code == 404


# Role list


async def test_roles_list_is_sorted_by_posted_at_desc_with_total(client):
    response = await client.get("/api/companies/northwind/roles")

    body = response.json()
    assert response.status_code == 200
    assert body["meta"] == {"total": 8}
    assert slugs(response)[:2] == ["junior-fullstack-engineer", "developer-advocate"]
    assert set(body["data"][0]) == {
        "slug",
        "title",
        "team",
        "location",
        "remote",
        "salary_min",
        "salary_max",
        "currency",
        "visa_sponsorship",
        "seniority",
        "skills",
        "posted_at",
    }
    assert body["data"][0]["posted_at"] == "2026-12-02"


@pytest.mark.parametrize(
    ("query", "expected"),
    [
        ("KUBERNETES", {"staff-backend-engineer", "site-reliability-engineer"}),
        ("lisbon", {"site-reliability-engineer", "product-designer"}),
        (
            "web platform",
            {"senior-frontend-engineer", "frontend-engineer", "engineering-manager-web"},
        ),
        ("Frontend", {"senior-frontend-engineer", "frontend-engineer"}),
        ("%", set()),
    ],
)
async def test_query_matches_title_team_location_and_skills(client, query, expected):
    response = await client.get("/api/companies/northwind/roles", params={"query": query})

    assert set(slugs(response)) == expected
    assert response.json()["meta"] == {"total": len(expected)}


async def test_remote_filter(client):
    response = await client.get("/api/companies/northwind/roles", params={"remote": "false"})

    assert set(slugs(response)) == {"site-reliability-engineer", "product-designer"}


async def test_visa_filter(client):
    response = await client.get("/api/companies/northwind/roles", params={"visa": "true"})

    assert set(slugs(response)) == {
        "senior-frontend-engineer",
        "staff-backend-engineer",
        "site-reliability-engineer",
        "engineering-manager-web",
    }


async def test_min_salary_keeps_roles_whose_max_reaches_it(client):
    response = await client.get("/api/companies/northwind/roles", params={"min_salary": 175000})

    assert set(slugs(response)) == {"staff-backend-engineer", "engineering-manager-web"}


async def test_filters_combine(client):
    params = {"query": "react", "remote": "true", "visa": "true", "min_salary": 130000}

    response = await client.get("/api/companies/northwind/roles", params=params)

    assert slugs(response) == ["senior-frontend-engineer", "engineering-manager-web"]


async def test_empty_filter_values_are_ignored(client):
    response = await client.get("/api/companies/northwind/roles?query=&remote=&visa=&min_salary=")

    assert response.status_code == 200
    assert response.json()["meta"] == {"total": 8}


async def test_closed_roles_are_not_listed(client, seeded_session):
    await seeded_session.execute(
        update(Role).where(Role.slug == "product-designer").values(status="closed")
    )

    response = await client.get("/api/companies/northwind/roles")

    assert "product-designer" not in slugs(response)


async def test_bad_filter_value_returns_422_naming_the_field(client):
    response = await client.get("/api/companies/northwind/roles", params={"min_salary": "lots"})

    assert response.status_code == 422
    assert response.json()["success"] is False
    assert "min_salary" in response.json()["error"]


# Role detail


async def test_role_detail_adds_nice_to_have_and_description(client):
    response = await client.get("/api/companies/northwind/roles/senior-frontend-engineer")

    data = response.json()["data"]
    assert response.status_code == 200
    assert data["nice_to_have"] == ["Next.js", "Accessibility", "GraphQL"]
    assert data["description"].startswith("Own the dashboard")
    assert data["skills"] == ["React", "TypeScript", "CSS", "Testing"]


async def test_missing_role_returns_404(client):
    response = await client.get("/api/companies/northwind/roles/astronaut")

    assert response.status_code == 404
    assert response.json() == {"success": False, "data": None, "error": "Role not found."}


async def test_role_from_another_company_is_not_found(client):
    response = await client.get("/api/companies/northwind/roles/platform-engineer")

    assert response.status_code == 404


# Fit check


async def test_fit_check_for_one_role_matches_hand_computed_score(client):
    body = {
        "skills": ["reactjs", "ts", "css", "next.js"],
        "years": 5,
        "location": "Lisbon",
        "needs_visa": False,
        "role_slug": "senior-frontend-engineer",
    }

    response = await client.post("/api/companies/northwind/fit-check", json=body)

    # 52.5 + 5 + 15 = 72.5, half-to-even -> 72
    assert response.status_code == 200
    assert response.json()["data"] == [
        {
            "role_slug": "senior-frontend-engineer",
            "title": "Senior Frontend Engineer",
            "score": 72,
            "matched": ["React", "TypeScript", "CSS"],
            "gaps": ["Testing"],
            "notes": [],
        }
    ]


async def test_fit_check_caps_score_when_visa_needed_and_not_sponsored(client):
    body = {
        "skills": ["AWS", "Terraform", "k8s", "CI/CD", "Go", "PCI DSS"],
        "years": 10,
        "location": "Toronto",
        "needs_visa": True,
        "role_slug": "platform-engineer",
    }

    response = await client.post("/api/companies/brightline/fit-check", json=body)

    result = response.json()["data"][0]
    assert result["score"] == 30
    assert result["notes"] == [
        "This role does not offer visa sponsorship.",
        "On-site or hybrid in Toronto, Canada.",
    ]


async def test_fit_check_ranks_roles_by_score_and_applies_limit(client):
    body = {"skills": ["React", "TypeScript"], "years": 4, "location": "", "needs_visa": False}

    response = await client.post("/api/companies/northwind/fit-check", json={**body, "limit": 3})

    scores = [result["score"] for result in response.json()["data"]]
    assert len(scores) == 3
    assert scores == sorted(scores, reverse=True)


async def test_fit_check_default_limit_is_five(client):
    body = {"skills": ["React"], "years": 1, "location": "", "needs_visa": False}

    response = await client.post("/api/companies/northwind/fit-check", json=body)

    assert len(response.json()["data"]) == 5


async def test_fit_check_unknown_role_returns_404(client):
    body = {"skills": ["React"], "years": 1, "location": "", "needs_visa": False}

    response = await client.post(
        "/api/companies/northwind/fit-check", json={**body, "role_slug": "astronaut"}
    )

    assert response.status_code == 404
    assert response.json()["error"] == "Role not found."


async def test_fit_check_rejects_an_email_field(client):
    body = {
        "skills": ["React"],
        "years": 1,
        "location": "",
        "needs_visa": False,
        "email": "ada@example.com",
    }

    response = await client.post("/api/companies/northwind/fit-check", json=body)

    assert response.status_code == 422
    assert response.json()["success"] is False
    assert response.json()["data"] is None
    assert "email" in response.json()["error"]
    assert "ada@example.com" not in response.text


@pytest.mark.parametrize(
    ("change", "field"),
    [
        ({"skills": []}, "skills"),
        ({"skills": ["x" * 61]}, "skills"),
        ({"years": 61}, "years"),
        ({"years": -1}, "years"),
        ({"location": "x" * 121}, "location"),
        ({"limit": 9}, "limit"),
    ],
)
async def test_fit_check_validates_bounds(client, change, field):
    body = {"skills": ["React"], "years": 1, "location": "", "needs_visa": False, **change}

    response = await client.post("/api/companies/northwind/fit-check", json=body)

    assert response.status_code == 422
    assert field in response.json()["error"]


# CORS on error responses


async def test_error_responses_still_carry_cors_headers(client):
    not_found = await client.get("/api/companies/nope", headers=NORTHWIND)
    invalid = await client.get(
        "/api/companies/northwind/roles", params={"min_salary": "x"}, headers=NORTHWIND
    )

    assert not_found.headers["access-control-allow-origin"] == "https://northwind.example"
    assert invalid.headers["access-control-allow-origin"] == "https://northwind.example"
