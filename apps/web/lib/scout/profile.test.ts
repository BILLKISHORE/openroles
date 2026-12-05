import { describe, expect, test } from "vitest";

import {
  EMPTY_PRIVATE,
  PRIVATE_FIELD_NAMES,
  SHAREABLE_FIELD_NAMES,
  parseSkills,
  profileProblems,
  sanitizePrivate,
  sanitizeShareable,
} from "./profile";

describe("parseSkills", () => {
  test("splits on commas and new lines and trims each skill", () => {
    expect(parseSkills(" React, TypeScript\nNode.js ")).toEqual(["React", "TypeScript", "Node.js"]);
  });

  test("drops repeats without caring about case", () => {
    expect(parseSkills("React, react, REACT")).toEqual(["React"]);
  });

  test("keeps at most 50 skills", () => {
    const many = Array.from({ length: 80 }, (_, index) => `skill${index}`).join(",");

    expect(parseSkills(many)).toHaveLength(50);
  });
});

describe("sanitizeShareable", () => {
  test("keeps valid values", () => {
    const profile = sanitizeShareable({
      skills: ["React", "Go"],
      years: 5,
      location: "Chennai, India",
      remote_preference: "remote",
      needs_visa: true,
      salary_floor: 80000,
    });

    expect(profile).toEqual({
      skills: ["React", "Go"],
      years: 5,
      location: "Chennai, India",
      remote_preference: "remote",
      needs_visa: true,
      salary_floor: 80000,
    });
  });

  test("drops private fields that were mixed in", () => {
    const profile = sanitizeShareable({ skills: ["React"], name: "Asha Rao", email: "asha@example.com", phone: "123" });

    expect(Object.keys(profile).sort()).toEqual([...SHAREABLE_FIELD_NAMES].sort());
    expect(JSON.stringify(profile)).not.toContain("Asha");
    expect(JSON.stringify(profile)).not.toContain("asha@example.com");
  });

  test("turns out-of-range numbers and unknown choices into safe defaults", () => {
    const profile = sanitizeShareable({ years: 400, salary_floor: -1, remote_preference: "moon", needs_visa: "yes" });

    expect(profile.years).toBeNull();
    expect(profile.salary_floor).toBeNull();
    expect(profile.remote_preference).toBe("any");
    expect(profile.needs_visa).toBe(false);
  });

  test("reads numbers typed into a form as text", () => {
    expect(sanitizeShareable({ years: "7", salary_floor: "90000.4" })).toMatchObject({ years: 7, salary_floor: 90000 });
  });

  test("returns an empty profile for input that is not an object", () => {
    expect(sanitizeShareable(null).skills).toEqual([]);
    expect(sanitizeShareable("x").location).toBe("");
  });
});

describe("sanitizePrivate", () => {
  test("keeps only name, email and phone", () => {
    const personal = sanitizePrivate({ name: " Asha Rao ", email: "asha@example.com", phone: "+91 98765 43210", skills: ["x"] });

    expect(personal).toEqual({ name: "Asha Rao", email: "asha@example.com", phone: "+91 98765 43210" });
    expect(Object.keys(personal).sort()).toEqual([...PRIVATE_FIELD_NAMES].sort());
  });
});

describe("profileProblems", () => {
  test("asks for at least one skill", () => {
    expect(profileProblems(sanitizeShareable({}), EMPTY_PRIVATE).skills).toMatch(/at least one skill/);
  });

  test("accepts an empty email but not a malformed one", () => {
    const shareable = sanitizeShareable({ skills: ["React"] });

    expect(profileProblems(shareable, EMPTY_PRIVATE)).toEqual({});
    expect(profileProblems(shareable, { ...EMPTY_PRIVATE, email: "asha@" }).email).toMatch(/email address/);
  });
});
