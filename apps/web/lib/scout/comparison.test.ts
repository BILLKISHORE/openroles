import { describe, expect, test } from "vitest";

import { fitBand, parseComparison, parseShortlist, yesNo } from "./comparison";

const ROW = { company: "kestrel", company_name: "Kestrel Health", role_title: "Senior React Engineer", role_slug: "senior-react-engineer" };

describe("parseComparison", () => {
  test("keeps rows that identify a role", () => {
    const comparison = parseComparison({ question: "React", rows: [ROW, { company: "x" }, null], shown_at: "2026-12-06T00:00:00Z" });

    expect(comparison?.rows).toEqual([ROW]);
    expect(comparison?.question).toBe("React");
  });

  test("returns null when nothing usable is stored", () => {
    expect(parseComparison(null)).toBeNull();
    expect(parseComparison({ rows: [] })).toBeNull();
    expect(parseComparison("text")).toBeNull();
  });
});

describe("parseShortlist", () => {
  test("returns an empty list for anything that is not a list", () => {
    expect(parseShortlist(null)).toEqual([]);
    expect(parseShortlist({})).toEqual([]);
  });

  test("drops entries without a role", () => {
    expect(parseShortlist([ROW, { note: "x" }])).toHaveLength(1);
  });
});

describe("labels", () => {
  test("says when a company did not state a fact", () => {
    expect(yesNo(undefined)).toBe("Not stated");
    expect(yesNo(true)).toBe("Yes");
    expect(yesNo(false)).toBe("No");
  });

  test("names the fit band on both sides of each boundary", () => {
    expect(fitBand(75)).toBe("Strong fit");
    expect(fitBand(74)).toBe("Partial fit");
    expect(fitBand(50)).toBe("Partial fit");
    expect(fitBand(49)).toBe("Weak fit");
    expect(fitBand(undefined)).toBe("No score");
  });
});
