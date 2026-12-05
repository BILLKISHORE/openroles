"""Database tables. See alembic/versions for the matching migrations."""

import uuid
from datetime import date, datetime
from typing import Any

from sqlalchemy import (
    BigInteger,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import ARRAY, JSONB, UUID
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(DeclarativeBase):
    pass


class Company(Base):
    __tablename__ = "companies"

    id: Mapped[int] = mapped_column(primary_key=True)
    slug: Mapped[str] = mapped_column(String(64), unique=True)
    name: Mapped[str] = mapped_column(String(120))
    tagline: Mapped[str] = mapped_column(String(240))
    origin: Mapped[str] = mapped_column(String(255))
    visa_sponsor: Mapped[bool]
    remote_policy: Mapped[str] = mapped_column(String(240))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    roles: Mapped[list["Role"]] = relationship(back_populates="company")


class Role(Base):
    __tablename__ = "roles"
    __table_args__ = (UniqueConstraint("company_id", "slug", name="uq_roles_company_slug"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    company_id: Mapped[int] = mapped_column(ForeignKey("companies.id", ondelete="CASCADE"))
    slug: Mapped[str] = mapped_column(String(96))
    title: Mapped[str] = mapped_column(String(160))
    team: Mapped[str] = mapped_column(String(96))
    location: Mapped[str] = mapped_column(String(160))
    remote: Mapped[bool]
    salary_min: Mapped[int] = mapped_column(Integer)
    salary_max: Mapped[int] = mapped_column(Integer)
    currency: Mapped[str] = mapped_column(String(3))
    visa_sponsorship: Mapped[bool]
    seniority: Mapped[str] = mapped_column(String(32))
    skills: Mapped[list[str]] = mapped_column(ARRAY(Text))
    nice_to_have: Mapped[list[str]] = mapped_column(ARRAY(Text))
    description: Mapped[str] = mapped_column(Text)
    posted_at: Mapped[date] = mapped_column(Date)
    status: Mapped[str] = mapped_column(String(16), server_default="open")

    company: Mapped[Company] = relationship(back_populates="roles")


class Application(Base):
    __tablename__ = "applications"

    id: Mapped[int] = mapped_column(primary_key=True)
    role_id: Mapped[int] = mapped_column(ForeignKey("roles.id", ondelete="RESTRICT"), index=True)
    candidate_name: Mapped[str] = mapped_column(String(160))
    candidate_email: Mapped[str] = mapped_column(String(254))
    shared_fields: Mapped[dict[str, Any]] = mapped_column(JSONB)
    cover_note: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    # The idempotency key: a repeated request_id returns the first receipt.
    request_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), unique=True)


class LlmUsage(Base):
    __tablename__ = "llm_usage"
    __table_args__ = (
        UniqueConstraint("day", "origin", "ip_hash", name="uq_llm_usage_day_origin_ip"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    day: Mapped[date] = mapped_column(Date, index=True)
    origin: Mapped[str] = mapped_column(String(255))
    ip_hash: Mapped[str] = mapped_column(String(64))
    input_tokens: Mapped[int] = mapped_column(BigInteger, server_default="0")
    output_tokens: Mapped[int] = mapped_column(BigInteger, server_default="0")
    requests: Mapped[int] = mapped_column(Integer, server_default="0")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
