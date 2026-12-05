"""Unit tests for the deterministic fit score. No database."""

from app.careers.fit import (
    CandidateProfile,
    RoleProfile,
    normalise_skill,
    rank_roles,
    score_role,
)

SENIOR_FRONTEND = RoleProfile(
    slug="senior-frontend-engineer",
    title="Senior Frontend Engineer",
    skills=("React", "TypeScript", "CSS", "Testing"),
    nice_to_have=("Next.js", "Accessibility", "GraphQL"),
    seniority="senior",
    remote=True,
    location="Remote (worldwide)",
    visa_sponsorship=True,
)

MID_ONSITE_NO_VISA = RoleProfile(
    slug="platform-engineer",
    title="Platform Engineer",
    skills=("AWS", "Terraform", "Kubernetes", "CI/CD"),
    nice_to_have=("Go", "PCI DSS"),
    seniority="mid",
    remote=False,
    location="Toronto, Canada",
    visa_sponsorship=False,
)

JUNIOR_NO_NICE = RoleProfile(
    slug="junior",
    title="Junior Engineer",
    skills=("JavaScript", "Node.js"),
    nice_to_have=(),
    seniority="junior",
    remote=True,
    location="Remote",
    visa_sponsorship=True,
)


def candidate(
    skills: tuple[str, ...], years: float = 10, needs_visa: bool = False
) -> CandidateProfile:
    return CandidateProfile(skills=skills, years=years, needs_visa=needs_visa)


def test_normalise_skill_lowercases_strips_and_collapses_spaces():
    assert normalise_skill("  Distributed    Systems ") == "distributed systems"


def test_normalise_skill_maps_aliases():
    aliases = ["ReactJS", "react.js", "TS", "js", "node", "NodeJS", "Postgres", "k8s"]

    result = [normalise_skill(alias) for alias in aliases]

    assert result == [
        "react",
        "react",
        "typescript",
        "javascript",
        "node.js",
        "node.js",
        "postgresql",
        "kubernetes",
    ]


def test_perfect_candidate_scores_100_with_no_notes():
    skills = ("React", "TypeScript", "CSS", "Testing", "Next.js", "GraphQL", "Accessibility")
    person = candidate(skills, years=5)

    result = score_role(SENIOR_FRONTEND, person)

    assert result.score == 100
    assert result.matched == ("React", "TypeScript", "CSS", "Testing")
    assert result.gaps == ()
    assert result.notes == ()


def test_aliases_match_and_half_points_round_half_to_even():
    # Arrange: 3 of 4 required (52.5) + 1 of 3 nice (5) + full experience (15) = 72.5
    person = candidate(("reactjs", "ts", "css", "next.js"), years=5)

    # Act
    result = score_role(SENIOR_FRONTEND, person)

    # Assert: Python round() is half-to-even, so 72.5 becomes 72
    assert result.score == 72
    assert result.matched == ("React", "TypeScript", "CSS")
    assert result.gaps == ("Testing",)


def test_matched_and_gaps_use_the_role_spelling():
    person = candidate(("k8s", "  terraform "), years=3)

    result = score_role(MID_ONSITE_NO_VISA, person)

    assert result.matched == ("Terraform", "Kubernetes")
    assert result.gaps == ("AWS", "CI/CD")


def test_visa_cap_limits_score_to_30_and_adds_note():
    person = candidate(("AWS", "Terraform", "Kubernetes", "CI/CD", "Go", "PCI DSS"), 3, True)

    result = score_role(MID_ONSITE_NO_VISA, person)

    assert result.score == 30
    assert "This role does not offer visa sponsorship." in result.notes


def test_visa_cap_does_not_raise_a_low_score():
    person = candidate(("AWS",), years=0, needs_visa=True)

    result = score_role(MID_ONSITE_NO_VISA, person)

    # 17.5 + 0 + 0 = 17.5, rounds half-to-even to 18
    assert result.score == 18


def test_needing_a_visa_is_fine_when_the_role_sponsors():
    person = candidate(("React", "TypeScript", "CSS", "Testing"), years=5, needs_visa=True)

    result = score_role(SENIOR_FRONTEND, person)

    assert result.score == 85
    assert result.notes == ()


def test_non_remote_role_adds_location_note():
    result = score_role(MID_ONSITE_NO_VISA, candidate(("AWS",), years=3))

    assert result.notes == ("On-site or hybrid in Toronto, Canada.",)


def test_years_exactly_at_expected_get_full_marks_and_no_note():
    person = candidate(("AWS", "Terraform", "Kubernetes", "CI/CD"), years=3)

    result = score_role(MID_ONSITE_NO_VISA, person)

    # 70 + 0 + 15
    assert result.score == 85
    assert not any("years" in note for note in result.notes)


def test_years_below_expected_scale_down_and_add_note():
    person = candidate(("AWS", "Terraform", "Kubernetes", "CI/CD"), years=1)

    result = score_role(MID_ONSITE_NO_VISA, person)

    # 70 + 0 + 15 * 1/3 = 75
    assert result.score == 75
    assert "This role usually expects 3 or more years of experience." in result.notes


def test_two_thirds_experience_does_not_drift():
    person = candidate(("AWS", "Terraform", "Kubernetes", "CI/CD"), years=2)

    result = score_role(MID_ONSITE_NO_VISA, person)

    # 70 + 0 + 15 * 2/3 = 80
    assert result.score == 80


def test_junior_role_gives_full_experience_marks_with_zero_years():
    person = candidate(("js", "nodejs"), years=0)

    result = score_role(JUNIOR_NO_NICE, person)

    # 70 + 0 (no nice-to-have, divisor floored at 1) + 15
    assert result.score == 85
    assert result.notes == ()


def test_senior_expects_five_years():
    person = candidate(("React", "TypeScript", "CSS", "Testing"), years=4.9)

    result = score_role(SENIOR_FRONTEND, person)

    # 70 + 0 + 15 * 0.98 = 84.7
    assert result.score == 85
    assert "This role usually expects 5 or more years of experience." in result.notes


def test_role_with_no_required_skills_gives_zero_skill_points():
    role = RoleProfile("x", "X", (), (), "junior", True, "Remote", True)

    result = score_role(role, candidate(("React",), years=0))

    assert result.score == 15


def test_rank_roles_sorts_by_score_desc_then_slug_and_applies_limit():
    person = candidate(("React", "TypeScript", "CSS", "Testing"), years=5)
    twin = RoleProfile(
        "aaa-twin", "Twin", SENIOR_FRONTEND.skills, (), "senior", True, "Remote", True
    )

    results = rank_roles((MID_ONSITE_NO_VISA, SENIOR_FRONTEND, twin), person, limit=2)

    assert [result.role_slug for result in results] == ["aaa-twin", "senior-frontend-engineer"]
    assert [result.score for result in results] == [85, 85]
