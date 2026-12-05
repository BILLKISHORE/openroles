"""Shared values for the careers API integration tests."""

import uuid

from app.config import Settings

SETTINGS = Settings(
    _env_file=None,
    database_url="postgresql+asyncpg://user:pass@localhost:5433/db",
    origin_scout="https://scout.example",
    origin_northwind="https://northwind.example",
    origin_kestrel="https://kestrel.example",
    origin_brightline="https://brightline.example",
)
NORTHWIND = {"Origin": "https://northwind.example"}


def application_body(**overrides: object) -> dict[str, object]:
    body: dict[str, object] = {
        "role_slug": "senior-frontend-engineer",
        "request_id": str(uuid.uuid4()),
        "candidate_name": "Ada Example",
        "candidate_email": "ada@example.com",
        "shared_fields": {"skills": ["React"], "years": 6, "location": "Lisbon"},
        "cover_note": "Hello.",
    }
    return {**body, **overrides}
