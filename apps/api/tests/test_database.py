"""Integration tests. They need the Postgres from docker-compose.yml, migrated to head."""

import pytest
from sqlalchemy import func, select, text
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.careers.seeding import seed
from app.config import get_settings
from app.db.models import Company, Role

pytestmark = pytest.mark.integration

ORIGINS = {
    "northwind": "https://northwind.example",
    "kestrel": "https://kestrel.example",
    "brightline": "https://brightline.example",
}


@pytest.fixture
async def session():
    """A session whose work is rolled back, so the test leaves the database as it was."""
    engine = create_async_engine(get_settings().database_url)
    async with engine.connect() as connection:
        transaction = await connection.begin()
        factory = async_sessionmaker(connection, expire_on_commit=False)
        async with factory() as session:
            yield session
        await transaction.rollback()
    await engine.dispose()


async def test_migrations_created_every_table(session):
    rows = await session.execute(
        text("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'")
    )

    assert {"companies", "roles", "applications", "llm_usage"} <= {row[0] for row in rows}


async def test_seed_writes_three_companies_with_eight_roles_each(session):
    await seed(session, ORIGINS)

    counts = await session.execute(
        select(Company.slug, func.count(Role.id)).join(Role).group_by(Company.slug)
    )
    assert dict(counts.all()) == {"northwind": 8, "kestrel": 8, "brightline": 8}


async def test_seed_twice_does_not_duplicate_rows(session):
    await seed(session, ORIGINS)
    await seed(session, ORIGINS)

    total = await session.scalar(select(func.count(Role.id)))
    assert total == 24


async def test_seed_stores_skills_as_an_array(session):
    await seed(session, ORIGINS)

    skills = await session.scalar(
        select(Role.skills).where(Role.slug == "senior-frontend-engineer")
    )
    assert skills == ["React", "TypeScript", "CSS", "Testing"]
