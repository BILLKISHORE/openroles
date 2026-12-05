import { describe, expect, test } from "vitest";

import { bridgeCsp, pageCsp } from "./csp";

const BASE = { nonce: "abc123", isDev: false, apiOrigin: "https://api.example", partnerOrigins: [] };

describe("pageCsp", () => {
  test("allows scripts only by nonce and never unsafe-inline", () => {
    const script = pageCsp(BASE).split("; ").find((part) => part.startsWith("script-src"));

    expect(script).toBe("script-src 'self' 'nonce-abc123' 'strict-dynamic'");
  });

  test("adds unsafe-eval only in development", () => {
    expect(pageCsp(BASE)).not.toContain("unsafe-eval");
    expect(pageCsp({ ...BASE, isDev: true })).toContain("'unsafe-eval'");
  });

  test("lets the page reach the API and frame nothing when it has no partners", () => {
    const csp = pageCsp(BASE);

    expect(csp).toContain("connect-src 'self' https://api.example");
    expect(csp).toContain("frame-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
  });

  test("lets a caller site fetch and frame exactly its partners", () => {
    const csp = pageCsp({ ...BASE, partnerOrigins: ["https://kestrel.example"] });

    expect(csp).toContain("frame-src https://kestrel.example");
    expect(csp).toMatch(/connect-src [^;]*https:\/\/kestrel\.example/);
  });
});

describe("bridgeCsp", () => {
  test("does not restrict who may frame the bridge", () => {
    expect(bridgeCsp("https://api.example")).not.toContain("frame-ancestors");
  });

  test("runs only this site's own scripts", () => {
    expect(bridgeCsp("https://api.example")).toContain("script-src 'self';");
  });
});
