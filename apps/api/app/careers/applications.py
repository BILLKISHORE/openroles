"""Submitting an application: origin check, role checks and request_id idempotency."""

from datetime import datetime

from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.careers import repository
from app.careers.responses import CareersError
from app.careers.schemas import ApplicationRequest, Receipt
from app.db.models import Company, Role

REFERENCE_PREFIXES = {"northwind": "NW", "kestrel": "KH", "brightline": "BF"}

WRONG_ORIGIN = "Applications must be sent from the company's careers site."
ROLE_NOT_FOUND = "Role not found."
ROLE_CLOSED = "This role is no longer open."
REQUEST_ID_REUSED = "This request_id was already used for a different role."


def check_origin(origin: str | None, expected: str | None) -> None:
    """Reject requests whose Origin is not the company's own site.

    This is not authentication: any non-browser client can set Origin. It only stops one
    company's site, or a random page in a browser, from posting applications to another company.
    """
    if expected is None or origin != expected:
        raise CareersError(403, WRONG_ORIGIN)


def _receipt(
    company: Company, role: Role, application_id: int, created_at: datetime, duplicate: bool
) -> Receipt:
    return Receipt(
        reference=f"{REFERENCE_PREFIXES[company.slug]}-{application_id:06d}",
        role_slug=role.slug,
        role_title=role.title,
        company=company.name,
        created_at=created_at,
        duplicate=duplicate,
    )


async def _existing_receipt(
    session: AsyncSession, company: Company, role: Role, body: ApplicationRequest
) -> Receipt | None:
    existing = await repository.find_application(session, body.request_id)
    if existing is None:
        return None
    if existing.role_id != role.id:
        raise CareersError(409, REQUEST_ID_REUSED)
    return _receipt(company, role, existing.id, existing.created_at, duplicate=True)


async def submit_application(
    session: AsyncSession, company: Company, body: ApplicationRequest
) -> Receipt:
    role = await repository.get_role(session, company.id, body.role_slug)
    if role is None:
        raise CareersError(404, ROLE_NOT_FOUND)
    if role.status != repository.OPEN:
        # A retry of an application sent before the role closed still gets its receipt.
        earlier = await _existing_receipt(session, company, role, body)
        if earlier is None:
            raise CareersError(409, ROLE_CLOSED)
        return earlier

    values = {
        "role_id": role.id,
        "candidate_name": body.candidate_name,
        "candidate_email": body.candidate_email,
        "shared_fields": body.shared_fields.model_dump(exclude_none=True),
        "cover_note": body.cover_note,
        "request_id": body.request_id,
    }
    try:
        created = await repository.insert_application(session, values)
    except IntegrityError:
        # The request_id is taken: a retry, or a concurrent request that won the race. Not
        # logged: the error text holds the insert parameters, including the name and email.
        earlier = await _existing_receipt(session, company, role, body)
        if earlier is None:
            raise
        return earlier
    await session.commit()
    return _receipt(company, role, created.id, created.created_at, duplicate=False)
