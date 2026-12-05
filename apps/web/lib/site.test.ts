import { describe, expect, test } from "vitest";

import { SITE_IDS, getSite, parseSiteId, resolveOrigins } from "./site";

const VALID_ENV = {
  ORIGIN_SCOUT: "https://scout.example",
  ORIGIN_NORTHWIND: "https://northwind.example",
  ORIGIN_KESTREL: "https://kestrel.example",
  ORIGIN_BRIGHTLINE: "https://brightline.example",
};

describe("parseSiteId", () => {
  test("returns the id for every known site", () => {
    for (const id of SITE_IDS) {
      expect(parseSiteId(id)).toBe(id);
    }
  });

  test("throws a clear error when SITE_ID is missing", () => {
    expect(() => parseSiteId(undefined)).toThrow(/SITE_ID is not set/);
  });

  test("throws and lists the valid ids when SITE_ID is unknown", () => {
    expect(() => parseSiteId("acme")).toThrow(/scout, northwind, kestrel, brightline/);
  });
});

describe("getSite", () => {
  test("marks scout as the caller site and the rest as companies", () => {
    expect(getSite("scout").kind).toBe("scout");
    expect(getSite("northwind").kind).toBe("company");
    expect(getSite("kestrel").kind).toBe("company");
    expect(getSite("brightline").kind).toBe("company");
  });

  test("gives every site its own accent colour", () => {
    const accents = SITE_IDS.map((id) => getSite(id).accent.light);

    expect(new Set(accents).size).toBe(SITE_IDS.length);
  });

  test("names a network for every site", () => {
    expect(getSite("scout").network).toBe("openroles_scout");
    expect(getSite("kestrel").network).toBe("kestrel_careers");
  });
});

describe("resolveOrigins", () => {
  test("returns one origin per site from the environment", () => {
    const origins = resolveOrigins(VALID_ENV);

    expect(origins.scout).toBe("https://scout.example");
    expect(origins.brightline).toBe("https://brightline.example");
  });

  test("throws and names the variable when an origin is missing", () => {
    const env = { ...VALID_ENV, ORIGIN_KESTREL: undefined };

    expect(() => resolveOrigins(env)).toThrow(/ORIGIN_KESTREL/);
  });

  test("rejects a value that is not a bare origin", () => {
    const env = { ...VALID_ENV, ORIGIN_SCOUT: "https://scout.example/app" };

    expect(() => resolveOrigins(env)).toThrow(/ORIGIN_SCOUT must be an origin/);
  });

  test("rejects two sites on the same origin", () => {
    const env = { ...VALID_ENV, ORIGIN_KESTREL: VALID_ENV.ORIGIN_SCOUT };

    expect(() => resolveOrigins(env)).toThrow(/share the origin/);
  });
});
