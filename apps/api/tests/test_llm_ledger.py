from contextlib import asynccontextmanager
from datetime import date

import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.config import get_settings
from app.db.models import LlmUsage
from app.limits.ledger import PostgresLedger, utc_today
from tests.llm_support import (
    SCOUT,
    URL,
    FakeLlmClient,
    chat_body,
    http_client,
    make_app,
    make_settings,
)

pytestmark = pytest.mark.integration

ORIGIN = "https://ledger-test.example"


@pytest.fixture
async def db_session():
    """A session whose work is rolled back after the test."""
    engine = create_async_engine(get_settings().database_url)
    async with engine.connect() as connection:
        transaction = await connection.begin()
        async with async_sessionmaker(connection, expire_on_commit=False)() as session:
            yield session
        await transaction.rollback()
    await engine.dispose()


@pytest.fixture
def ledger(db_session):
    @asynccontextmanager
    async def shared_session():
        yield db_session

    return PostgresLedger(shared_session)


async def rows_for(session, origin):
    result = await session.execute(select(LlmUsage).where(LlmUsage.origin == origin))
    return result.scalars().all()


def test_utc_today_is_a_date():
    assert isinstance(utc_today(), date)


async def test_record_inserts_then_adds_to_the_same_day_origin_and_ip_row(ledger, db_session):
    await ledger.record(ORIGIN, "a" * 64, 100, 20)
    await ledger.record(ORIGIN, "a" * 64, 50, 5)

    rows = await rows_for(db_session, ORIGIN)

    assert len(rows) == 1
    await db_session.refresh(rows[0])
    assert (rows[0].input_tokens, rows[0].output_tokens, rows[0].requests) == (150, 25, 2)
    assert rows[0].day == utc_today()


async def test_record_keeps_a_separate_row_per_ip_hash(ledger, db_session):
    await ledger.record(ORIGIN, "a" * 64, 10, 1)
    await ledger.record(ORIGIN, "b" * 64, 10, 1)

    assert len(await rows_for(db_session, ORIGIN)) == 2


async def test_tokens_used_today_sums_input_and_output_across_rows(ledger):
    before = await ledger.tokens_used_today()

    await ledger.record(ORIGIN, "a" * 64, 100, 20)
    await ledger.record(ORIGIN, "b" * 64, 30, 7)

    assert await ledger.tokens_used_today() - before == 157


async def test_tokens_used_today_ignores_other_days(db_session):
    @asynccontextmanager
    async def shared_session():
        yield db_session

    yesterday = PostgresLedger(shared_session, today=lambda: date(2020, 1, 1))
    today = PostgresLedger(shared_session)
    before = await today.tokens_used_today()

    await yesterday.record(ORIGIN, "a" * 64, 999, 1)

    assert await today.tokens_used_today() == before
    assert await yesterday.tokens_used_today() == 1000


async def test_the_api_spends_the_budget_then_answers_429_with_cors_headers(ledger, db_session):
    budget = await ledger.tokens_used_today() + 17
    app = make_app(FakeLlmClient(), ledger, make_settings(daily_token_budget=budget))

    async with http_client(app) as client:
        first = await client.post(URL, json=chat_body(), headers=SCOUT)
        second = await client.post(URL, json=chat_body(), headers=SCOUT)

    rows = await rows_for(db_session, SCOUT["Origin"])
    assert first.status_code == 200
    assert second.status_code == 429
    assert second.headers["content-type"].startswith("text/plain")
    assert "free allowance" in second.text
    assert second.headers["access-control-allow-origin"] == SCOUT["Origin"]
    assert "127.0.0.1" not in rows[0].ip_hash and len(rows[0].ip_hash) == 64
