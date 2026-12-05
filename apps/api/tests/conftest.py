import httpx
import pytest
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.careers.seeding import seed
from app.config import get_settings
from app.db.session import get_session
from app.main import create_app
from tests.careers_support import SETTINGS


@pytest.fixture
async def seeded_session():
    """A seeded session whose work is rolled back after the test."""
    engine = create_async_engine(get_settings().database_url)
    async with engine.connect() as connection:
        transaction = await connection.begin()
        factory = async_sessionmaker(connection, expire_on_commit=False)
        async with factory() as session:
            await seed(session, SETTINGS.company_origins)
            yield session
        await transaction.rollback()
    await engine.dispose()


@pytest.fixture
async def client(seeded_session):
    """An API client whose requests all share `seeded_session`."""
    app = create_app(SETTINGS)

    async def override_session():
        yield seeded_session

    app.dependency_overrides[get_session] = override_session
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        yield client
