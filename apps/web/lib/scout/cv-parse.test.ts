import { describe, expect, test } from "vitest";

import { guessProfileFromCv } from "./cv-parse";

const CV = `Asha Rao
Senior Frontend Engineer
asha.rao@example.com | +91 98765 43210
Location: Chennai, India

Summary
7 years of professional experience building web apps with React, TypeScript and Node.js.
Also worked with PostgreSQL, Docker and CI/CD pipelines. Some Go.
`;

describe("guessProfileFromCv", () => {
  test("finds the private details", () => {
    const { personal } = guessProfileFromCv(CV);

    expect(personal).toEqual({ name: "Asha Rao", email: "asha.rao@example.com", phone: "+91 98765 43210" });
  });

  test("finds known skills in the roles' spelling", () => {
    const { shareable } = guessProfileFromCv(CV);

    expect(shareable.skills).toEqual(
      expect.arrayContaining(["React", "TypeScript", "Node.js", "PostgreSQL", "Docker", "CI/CD", "Go"]),
    );
  });

  test("does not find a skill inside a longer word", () => {
    const { shareable } = guessProfileFromCv("I enjoy Google Docs and Javanese culture.");

    expect(shareable.skills ?? []).not.toContain("Go");
    expect(shareable.skills ?? []).not.toContain("Java");
  });

  test("finds years of experience and location", () => {
    const { shareable } = guessProfileFromCv(CV);

    expect(shareable.years).toBe(7);
    expect(shareable.location).toBe("Chennai, India");
  });

  test("leaves out everything it cannot find", () => {
    expect(guessProfileFromCv("nothing useful here")).toEqual({ shareable: {}, personal: {} });
  });

  test("never puts private details into the shareable half", () => {
    const { shareable } = guessProfileFromCv(CV);

    expect(JSON.stringify(shareable)).not.toMatch(/Asha|example\.com|98765/);
  });
});
