"""Database queries for the careers API. Routes call these instead of building SQL."""

import uuid
from dataclasses import dataclass
from datetime import datetime
from typing import Any

from sqlalchemy import Text, func, insert, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Application, Company, Role

OPEN = "open"
# Joins skills for a substring search; a control character so a query never spans two skills.
SKILL_SEPARATOR = "\x1f"


@dataclass(frozen=True)
class RoleFilters:
    query: str | None = None
    remote: bool | None = None
    visa: bool | None = None
    min_salary: int | None = None


@dataclass(frozen=True)
class NewApplication:
    id: int
    created_at: datetime


async def get_company(session: AsyncSession, slug: str) -> Company | None:
    return await session.scalar(select(Company).where(Company.slug == slug))


async def count_open_roles(session: AsyncSession, company_id: int) -> int:
    count = await session.scalar(
        select(func.count(Role.id)).where(Role.company_id == company_id, Role.status == OPEN)
    )
    return count or 0


def _query_clause(query: str) -> Any:
    skills_text = func.array_to_string(Role.skills, SKILL_SEPARATOR, type_=Text)
    return or_(
        Role.title.icontains(query, autoescape=True),
        Role.team.icontains(query, autoescape=True),
        Role.location.icontains(query, autoescape=True),
        skills_text.icontains(query, autoescape=True),
    )


async def list_open_roles(
    session: AsyncSession, company_id: int, filters: RoleFilters
) -> list[Role]:
    statement = select(Role).where(Role.company_id == company_id, Role.status == OPEN)
    if filters.query:
        statement = statement.where(_query_clause(filters.query))
    if filters.remote is not None:
        statement = statement.where(Role.remote == filters.remote)
    if filters.visa is not None:
        statement = statement.where(Role.visa_sponsorship == filters.visa)
    if filters.min_salary is not None:
        statement = statement.where(Role.salary_max >= filters.min_salary)
    statement = statement.order_by(Role.posted_at.desc(), Role.slug)
    return list(await session.scalars(statement))


async def get_role(session: AsyncSession, company_id: int, slug: str) -> Role | None:
    """Find a role whatever its status. Callers decide what a closed role means."""
    return await session.scalar(
        select(Role).where(Role.company_id == company_id, Role.slug == slug)
    )


async def find_application(session: AsyncSession, request_id: uuid.UUID) -> Application | None:
    return await session.scalar(select(Application).where(Application.request_id == request_id))


async def insert_application(session: AsyncSession, values: dict[str, Any]) -> NewApplication:
    """Insert inside a SAVEPOINT, so a unique violation leaves the outer transaction usable.

    :raises IntegrityError: When the request_id already exists.
    """
    async with session.begin_nested():
        row = (
            await session.execute(
                insert(Application).values(values).returning(Application.id, Application.created_at)
            )
        ).one()
    return NewApplication(id=row.id, created_at=row.created_at)
