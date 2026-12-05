"""Write the fictional companies and roles to the database. Safe to run again."""

from collections.abc import Mapping

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.careers.seed_data import COMPANIES, ROLES
from app.db.models import Company, Role

ROLE_FIELDS = (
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
    "description",
    "posted_at",
)


async def seed(session: AsyncSession, company_origins: Mapping[str, str]) -> dict[str, int]:
    """Upsert every seed company and role.

    :param session: An open session. The caller commits.
    :param company_origins: Each company slug mapped to its site origin.
    :return: How many companies and roles the seed holds.
    :raises KeyError: When a company has no origin.
    """
    for company in COMPANIES:
        values = {
            "slug": company.slug,
            "name": company.name,
            "tagline": company.tagline,
            "origin": company_origins[company.slug],
            "visa_sponsor": company.visa_sponsor,
            "remote_policy": company.remote_policy,
        }
        updates = {key: value for key, value in values.items() if key != "slug"}
        await session.execute(
            insert(Company)
            .values(values)
            .on_conflict_do_update(index_elements=["slug"], set_=updates)
        )

    company_ids = dict((await session.execute(select(Company.slug, Company.id))).all())
    for role in ROLES:
        values = {field: getattr(role, field) for field in ROLE_FIELDS}
        values["company_id"] = company_ids[role.company_slug]
        values["skills"] = list(role.skills)
        values["nice_to_have"] = list(role.nice_to_have)
        updates = {key: value for key, value in values.items() if key not in ("company_id", "slug")}
        await session.execute(
            insert(Role)
            .values(values)
            .on_conflict_do_update(constraint="uq_roles_company_slug", set_=updates)
        )
    return {"companies": len(COMPANIES), "roles": len(ROLES)}
