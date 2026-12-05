"""The daily token ledger in `llm_usage`: what the sites have spent today, in UTC."""

from collections.abc import Callable
from contextlib import AbstractAsyncContextManager
from datetime import UTC, date, datetime
from typing import Protocol

from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import LlmUsage
from app.db.session import get_session_factory

USAGE_KEY = "uq_llm_usage_day_origin_ip"

SessionFactory = Callable[[], AbstractAsyncContextManager[AsyncSession]]


def utc_today() -> date:
    return datetime.now(UTC).date()


class UsageLedger(Protocol):
    async def tokens_used_today(self) -> int: ...

    async def record(
        self, origin: str, ip_hash: str, input_tokens: int, output_tokens: int
    ) -> None: ...


class PostgresLedger:
    def __init__(self, session_factory: SessionFactory, today: Callable[[], date] = utc_today):
        self._session_factory = session_factory
        self._today = today

    async def tokens_used_today(self) -> int:
        """Input plus output tokens over every origin and visitor today."""
        total = func.coalesce(func.sum(LlmUsage.input_tokens + LlmUsage.output_tokens), 0)
        statement = select(total).where(LlmUsage.day == self._today())
        async with self._session_factory() as session:
            return int((await session.execute(statement)).scalar_one())

    async def record(
        self, origin: str, ip_hash: str, input_tokens: int, output_tokens: int
    ) -> None:
        """Add one request's tokens to today's row for this origin and visitor."""
        row = insert(LlmUsage).values(
            day=self._today(),
            origin=origin,
            ip_hash=ip_hash,
            input_tokens=input_tokens,
            output_tokens=output_tokens,
            requests=1,
        )
        statement = row.on_conflict_do_update(
            constraint=USAGE_KEY,
            set_={
                "input_tokens": LlmUsage.input_tokens + row.excluded.input_tokens,
                "output_tokens": LlmUsage.output_tokens + row.excluded.output_tokens,
                "requests": LlmUsage.requests + 1,
            },
        )
        async with self._session_factory() as session:
            await session.execute(statement)
            await session.commit()


def get_ledger() -> UsageLedger:
    """FastAPI dependency. Tests override it with a ledger on their own session."""
    return PostgresLedger(get_session_factory())
