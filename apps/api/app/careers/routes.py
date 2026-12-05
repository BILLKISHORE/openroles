"""Careers endpoints under /api/companies/{slug}. Every response uses the JSON envelope."""

from typing import Annotated

from fastapi import APIRouter, Depends, Query, Request
from fastapi.responses import JSONResponse
from pydantic import BeforeValidator, NonNegativeInt
from sqlalchemy.ext.asyncio import AsyncSession

from app.careers import repository
from app.careers.applications import ROLE_NOT_FOUND, check_origin, submit_application
from app.careers.fit import CandidateProfile, RoleProfile, rank_roles
from app.careers.repository import RoleFilters
from app.careers.responses import CareersError, envelope
from app.careers.schemas import (
    ApplicationRequest,
    CompanyOut,
    FitCheckRequest,
    FitResultOut,
    RoleDetail,
    RoleSummary,
)
from app.config import Settings
from app.db.models import Company, Role
from app.db.session import get_session

COMPANY_NOT_FOUND = "Company not found."

router = APIRouter(prefix="/api/companies")

Session = Annotated[AsyncSession, Depends(get_session)]


def _blank_to_none(value: object) -> object:
    """Treat `?remote=` the same as leaving the parameter out."""
    return None if value == "" else value


OptionalBool = Annotated[bool | None, BeforeValidator(_blank_to_none), Query()]
OptionalSalary = Annotated[NonNegativeInt | None, BeforeValidator(_blank_to_none), Query()]
OptionalText = Annotated[str | None, Query(max_length=120)]


async def load_company(slug: str, session: Session) -> Company:
    company = await repository.get_company(session, slug)
    if company is None:
        raise CareersError(404, COMPANY_NOT_FOUND)
    return company


CompanyDep = Annotated[Company, Depends(load_company)]


def _settings(request: Request) -> Settings:
    return request.app.state.settings


def _profile(role: Role) -> RoleProfile:
    return RoleProfile(
        slug=role.slug,
        title=role.title,
        skills=tuple(role.skills),
        nice_to_have=tuple(role.nice_to_have),
        seniority=role.seniority,
        remote=role.remote,
        location=role.location,
        visa_sponsorship=role.visa_sponsorship,
    )


async def _open_role_or_404(session: AsyncSession, company: Company, slug: str) -> Role:
    role = await repository.get_role(session, company.id, slug)
    if role is None or role.status != repository.OPEN:
        raise CareersError(404, ROLE_NOT_FOUND)
    return role


@router.get("/{slug}")
async def get_company(company: CompanyDep, session: Session) -> JSONResponse:
    count = await repository.count_open_roles(session, company.id)
    facts = CompanyOut(
        slug=company.slug,
        name=company.name,
        tagline=company.tagline,
        origin=company.origin,
        visa_sponsor=company.visa_sponsor,
        remote_policy=company.remote_policy,
        open_role_count=count,
    )
    return envelope(facts.model_dump(mode="json"))


@router.get("/{slug}/roles")
async def list_roles(
    company: CompanyDep,
    session: Session,
    query: OptionalText = None,
    remote: OptionalBool = None,
    visa: OptionalBool = None,
    min_salary: OptionalSalary = None,
) -> JSONResponse:
    filters = RoleFilters(query=query, remote=remote, visa=visa, min_salary=min_salary)
    roles = await repository.list_open_roles(session, company.id, filters)
    items = [RoleSummary.model_validate(role).model_dump(mode="json") for role in roles]
    return envelope(items, meta={"total": len(items)})


@router.get("/{slug}/roles/{role_slug}")
async def get_role(company: CompanyDep, session: Session, role_slug: str) -> JSONResponse:
    role = await _open_role_or_404(session, company, role_slug)
    return envelope(RoleDetail.model_validate(role).model_dump(mode="json"))


@router.post("/{slug}/fit-check")
async def fit_check(company: CompanyDep, session: Session, body: FitCheckRequest) -> JSONResponse:
    if body.role_slug is not None:
        roles = [await _open_role_or_404(session, company, body.role_slug)]
    else:
        roles = await repository.list_open_roles(session, company.id, RoleFilters())
    person = CandidateProfile(
        skills=tuple(body.skills), years=body.years, needs_visa=body.needs_visa
    )
    results = rank_roles((_profile(role) for role in roles), person, body.limit)
    data = [FitResultOut.model_validate(result).model_dump(mode="json") for result in results]
    return envelope(data)


@router.post("/{slug}/applications")
async def apply(
    request: Request, company: CompanyDep, session: Session, body: ApplicationRequest
) -> JSONResponse:
    expected_origin = _settings(request).company_origins.get(company.slug)
    check_origin(request.headers.get("origin"), expected_origin)
    receipt = await submit_application(session, company, body)
    status_code = 200 if receipt.duplicate else 201
    return envelope(receipt.model_dump(mode="json"), status_code=status_code)
