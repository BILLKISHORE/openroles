"""Deterministic fit score between a candidate and a role. Pure Python: no database, no LLM.

Skills are normalised before comparing: lower-case, trimmed, inner whitespace collapsed to one
space, then mapped through SKILL_ALIASES (for example "ReactJS" -> "react", "k8s" ->
"kubernetes"). Both the candidate's skills and the role's skills go through the same steps.

Score parts:

- skills = 70 * matched / required, where matched counts the role's required skills the
  candidate has. A role with no required skills gives 0 here.
- nice = 15 * (nice-to-have skills the candidate has) / max(1, nice-to-have count).
- experience = 15 * min(1, years / expected), where expected comes from EXPECTED_YEARS by
  seniority (junior 0, mid 3, senior 5, staff 8, manager 7). Expected 0, or an unknown
  seniority, gives full marks.

score = round(skills + nice + experience), using Python's round(), which rounds halves to the
nearest even number (72.5 -> 72, 17.5 -> 18). If the candidate needs a visa and the role does not
sponsor, the score is capped at VISA_CAP (30).

Notes: a visa note when the cap applies, a location note when the role is not remote, and an
experience note when years < expected.
"""

from collections.abc import Iterable
from dataclasses import dataclass

SKILLS_WEIGHT = 70
NICE_WEIGHT = 15
EXPERIENCE_WEIGHT = 15
VISA_CAP = 30

EXPECTED_YEARS: dict[str, int] = {"junior": 0, "mid": 3, "senior": 5, "staff": 8, "manager": 7}

SKILL_ALIASES: dict[str, str] = {
    "reactjs": "react",
    "react.js": "react",
    "ts": "typescript",
    "js": "javascript",
    "node": "node.js",
    "nodejs": "node.js",
    "postgres": "postgresql",
    "k8s": "kubernetes",
    "golang": "go",
}

VISA_NOTE = "This role does not offer visa sponsorship."


@dataclass(frozen=True)
class RoleProfile:
    slug: str
    title: str
    skills: tuple[str, ...]
    nice_to_have: tuple[str, ...]
    seniority: str
    remote: bool
    location: str
    visa_sponsorship: bool


@dataclass(frozen=True)
class CandidateProfile:
    skills: tuple[str, ...]
    years: float
    needs_visa: bool


@dataclass(frozen=True)
class FitResult:
    role_slug: str
    title: str
    score: int
    matched: tuple[str, ...]
    gaps: tuple[str, ...]
    notes: tuple[str, ...]


def normalise_skill(skill: str) -> str:
    collapsed = " ".join(skill.lower().split())
    return SKILL_ALIASES.get(collapsed, collapsed)


def _experience_part(years: float, expected: int) -> float:
    if expected <= 0:
        return float(EXPERIENCE_WEIGHT)
    return EXPERIENCE_WEIGHT * min(1.0, years / expected)


def _notes(role: RoleProfile, person: CandidateProfile, expected: int) -> tuple[str, ...]:
    notes: list[str] = []
    if person.needs_visa and not role.visa_sponsorship:
        notes.append(VISA_NOTE)
    if not role.remote:
        notes.append(f"On-site or hybrid in {role.location}.")
    if person.years < expected:
        notes.append(f"This role usually expects {expected} or more years of experience.")
    return tuple(notes)


def score_role(role: RoleProfile, person: CandidateProfile) -> FitResult:
    have = frozenset(normalise_skill(skill) for skill in person.skills)
    matched = tuple(skill for skill in role.skills if normalise_skill(skill) in have)
    gaps = tuple(skill for skill in role.skills if normalise_skill(skill) not in have)
    nice_hits = sum(1 for skill in role.nice_to_have if normalise_skill(skill) in have)
    expected = EXPECTED_YEARS.get(role.seniority, 0)

    skills_part = SKILLS_WEIGHT * len(matched) / len(role.skills) if role.skills else 0.0
    nice_part = NICE_WEIGHT * nice_hits / max(1, len(role.nice_to_have))
    score = round(skills_part + nice_part + _experience_part(person.years, expected))
    if person.needs_visa and not role.visa_sponsorship:
        score = min(score, VISA_CAP)

    return FitResult(
        role_slug=role.slug,
        title=role.title,
        score=score,
        matched=matched,
        gaps=gaps,
        notes=_notes(role, person, expected),
    )


def rank_roles(
    roles: Iterable[RoleProfile], person: CandidateProfile, limit: int
) -> tuple[FitResult, ...]:
    """Score every role, best first. Ties break on role slug so the order is stable."""
    results = sorted(
        (score_role(role, person) for role in roles),
        key=lambda result: (-result.score, result.role_slug),
    )
    return tuple(results[:limit])
