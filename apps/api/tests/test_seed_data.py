from collections import Counter

from app.careers.seed_data import COMPANIES, ROLES

ROLES_PER_COMPANY = 8


def test_there_are_three_companies_with_unique_slugs():
    slugs = [company.slug for company in COMPANIES]

    assert sorted(slugs) == ["brightline", "kestrel", "northwind"]


def test_every_company_has_eight_roles():
    counts = Counter(role.company_slug for role in ROLES)

    assert counts == {company.slug: ROLES_PER_COMPANY for company in COMPANIES}


def test_role_slugs_are_unique_within_a_company():
    keys = [(role.company_slug, role.slug) for role in ROLES]

    assert len(set(keys)) == len(keys)


def test_every_salary_range_is_ordered_and_positive():
    for role in ROLES:
        assert 0 < role.salary_min <= role.salary_max, role.slug


def test_every_role_lists_required_skills():
    for role in ROLES:
        assert len(role.skills) >= 3, role.slug


def test_each_company_mixes_remote_and_onsite_roles():
    for company in COMPANIES:
        roles = [role for role in ROLES if role.company_slug == company.slug]

        assert {role.remote for role in roles} == {True, False}, company.slug


def test_a_sponsoring_company_sponsors_some_roles_but_not_all():
    for company in COMPANIES:
        if not company.visa_sponsor:
            continue
        roles = [role for role in ROLES if role.company_slug == company.slug]

        assert {role.visa_sponsorship for role in roles} == {True, False}, company.slug


def test_the_companies_differ_on_visa_sponsorship():
    assert {company.visa_sponsor for company in COMPANIES} == {True, False}


def test_a_company_that_does_not_sponsor_visas_has_no_sponsoring_role():
    sponsors = {company.slug: company.visa_sponsor for company in COMPANIES}

    for role in ROLES:
        if role.visa_sponsorship:
            assert sponsors[role.company_slug], role.slug
