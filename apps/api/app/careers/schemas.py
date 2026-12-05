"""Request and response shapes for the careers API."""

import re
import uuid
from datetime import date, datetime
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator

# Deliberately simple: one @, no spaces, a dot in the domain. Not a full RFC 5322 check.
EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

SkillName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=60)]
RoleSlug = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=96)]


class CompanyOut(BaseModel):
    model_config = ConfigDict(frozen=True)

    slug: str
    name: str
    tagline: str
    origin: str
    visa_sponsor: bool
    remote_policy: str
    open_role_count: int


class RoleSummary(BaseModel):
    model_config = ConfigDict(frozen=True, from_attributes=True)

    slug: str
    title: str
    team: str
    location: str
    remote: bool
    salary_min: int
    salary_max: int
    currency: str
    visa_sponsorship: bool
    seniority: str
    skills: list[str]
    posted_at: date


class RoleDetail(RoleSummary):
    nice_to_have: list[str]
    description: str


class FitCheckRequest(BaseModel):
    # extra="forbid" means a name, email or phone sent here is rejected, never stored or logged.
    model_config = ConfigDict(extra="forbid", frozen=True)

    skills: list[SkillName] = Field(min_length=1, max_length=50)
    years: float = Field(ge=0, le=60)
    location: str = Field(max_length=120)
    needs_visa: bool
    role_slug: RoleSlug | None = None
    limit: int = Field(default=5, ge=1, le=8)


class FitResultOut(BaseModel):
    model_config = ConfigDict(frozen=True, from_attributes=True)

    role_slug: str
    title: str
    score: int = Field(ge=0, le=100)
    matched: list[str]
    gaps: list[str]
    notes: list[str]


class SharedFields(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    skills: list[SkillName] | None = Field(default=None, max_length=50)
    years: float | None = Field(default=None, ge=0, le=60)
    location: str | None = Field(default=None, max_length=120)
    needs_visa: bool | None = None


class ApplicationRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    role_slug: RoleSlug
    request_id: uuid.UUID
    candidate_name: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=160)
    ]
    candidate_email: Annotated[str, StringConstraints(strip_whitespace=True, max_length=254)]
    shared_fields: SharedFields
    cover_note: str | None = Field(default=None, max_length=2000)

    @field_validator("candidate_email")
    @classmethod
    def require_email_shape(cls, value: str) -> str:
        if not EMAIL_PATTERN.fullmatch(value):
            raise ValueError("must be a valid email address")
        return value


class Receipt(BaseModel):
    """What the candidate gets back. Never includes their name or email."""

    model_config = ConfigDict(frozen=True)

    reference: str
    role_slug: str
    role_title: str
    company: str
    created_at: datetime
    duplicate: bool
