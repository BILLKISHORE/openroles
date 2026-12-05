import { describe, expect, test } from "vitest";

import { agentFileFor } from "./agent-files";

describe("agentFileFor", () => {
  test("treats the manifest as a public JSON file", () => {
    expect(agentFileFor("/agent-manifest.json")).toEqual({
      path: "/agent-manifest.json",
      kind: "public",
      contentType: "application/json; charset=utf-8",
    });
  });

  test("treats the network file, links and discovery files as public files", () => {
    expect(agentFileFor("/kestrel_careers.network.json")?.kind).toBe("public");
    expect(agentFileFor("/links.json")?.kind).toBe("public");
    expect(agentFileFor("/.well-known/nsdeploy.json")?.kind).toBe("public");
  });

  test("marks bridge files so they can be framed by other sites", () => {
    expect(agentFileFor("/bridge/action-bridge.html")).toEqual({
      path: "/bridge/action-bridge.html",
      kind: "bridge",
      contentType: "text/html; charset=utf-8",
    });
  });

  test("serves action modules as JavaScript without the public CORS mark", () => {
    const file = agentFileFor("/agent/site-actions.js");

    expect(file?.kind).toBe("module");
    expect(file?.contentType).toBe("text/javascript; charset=utf-8");
  });

  test("ignores ordinary pages and the shared runtime", () => {
    expect(agentFileFor("/")).toBeNull();
    expect(agentFileFor("/roles/senior-frontend-engineer")).toBeNull();
    expect(agentFileFor("/runtime/index.js")).toBeNull();
  });

  test("refuses path traversal and odd characters", () => {
    expect(agentFileFor("/agent/../agent-manifest.json")).toBeNull();
    expect(agentFileFor("/agent/%2e%2e/secret.js")).toBeNull();
    expect(agentFileFor("/bridge//x.js")).toBeNull();
  });

  test("refuses file types the agent bundle never holds", () => {
    expect(agentFileFor("/agent/notes.txt")).toBeNull();
    expect(agentFileFor("/bridge/.env")).toBeNull();
  });
});
