import { describe, expect, test } from "vitest";

import { formatPostedDate, formatSalaryRange, parseRoleFilters, roleFiltersToQuery } from "./format";

describe("parseRoleFilters", () => {
  test("reads every filter from the URL", () => {
    const filters = parseRoleFilters({ query: " react ", remote: "true", visa: "true", min_salary: "80000" });

    expect(filters).toEqual({ query: "react", remote: true, visa: true, minSalary: 80000 });
  });

  test("returns no filters for an empty URL", () => {
    expect(parseRoleFilters({})).toEqual({});
  });

  test("drops a salary that is not a positive whole number", () => {
    expect(parseRoleFilters({ min_salary: "lots" })).toEqual({});
    expect(parseRoleFilters({ min_salary: "-5" })).toEqual({});
    expect(parseRoleFilters({ min_salary: "99999999" })).toEqual({});
  });

  test("uses the first value when a parameter repeats", () => {
    expect(parseRoleFilters({ query: ["go", "rust"] })).toEqual({ query: "go" });
  });

  test("cuts an overlong query to the API's limit", () => {
    expect(parseRoleFilters({ query: "x".repeat(200) }).query).toHaveLength(80);
  });
});

describe("roleFiltersToQuery", () => {
  test("builds the API query string", () => {
    expect(roleFiltersToQuery({ query: "react", remote: true, minSalary: 80000 })).toBe(
      "?query=react&remote=true&min_salary=80000",
    );
  });

  test("returns an empty string when there are no filters", () => {
    expect(roleFiltersToQuery({})).toBe("");
  });
});

describe("formatting", () => {
  test("shows a salary range in compact currency", () => {
    expect(formatSalaryRange({ salary_min: 95000, salary_max: 130000, currency: "USD" })).toBe("$95K to $130K");
  });

  test("shows a posted date without shifting the day across time zones", () => {
    expect(formatPostedDate("2026-11-18")).toBe("Nov 18, 2026");
  });
});
