import { describe, expect, test } from "vitest";

import { fixtureFile, fixtureManifest, fixtureNetwork } from "./conformance-fixtures";

const CONTEXT = {
  origin: "https://scout.example",
  peerNetworkUrl: "https://kestrel.example/kestrel_careers",
  deniedNetworkUrl: "https://northwind.example/northwind_careers",
};

interface Network {
  tools: { name: string; tools: unknown[]; allow?: unknown }[];
}

describe("conformance fixtures", () => {
  test("the working fixture is a two-agent network that names one shareable private field", () => {
    const network = fixtureNetwork("ok", CONTEXT) as Network;

    expect(network.tools.map((agent) => agent.name)).toEqual(["desk", "helper"]);
    expect(network.tools[0].allow).toEqual({ to_downstream: { sly_data: ["years"] } });
    expect(network.tools[0].tools).toContain(CONTEXT.peerNetworkUrl);
  });

  test("the invalid fixture references an agent that does not exist", () => {
    const network = fixtureNetwork("invalid", CONTEXT) as Network;

    expect(network.tools[0].tools).toContain("ghost");
    expect(network.tools.map((agent) => agent.name)).not.toContain("ghost");
  });

  test("the cycle fixture calls its own network URL", () => {
    const network = fixtureNetwork("cycle", CONTEXT) as Network;

    const manifest = fixtureManifest("cycle", CONTEXT) as { allowed_peers: string[] };

    expect(network.tools[0].tools).toContain("https://scout.example/conformance/fixtures/cycle/conformance_cycle");
    expect(manifest.allowed_peers).toEqual(["https://scout.example"]);
  });

  test("the denied fixture calls an origin its manifest does not allow", () => {
    const manifest = fixtureManifest("denied", CONTEXT) as { allowed_peers: string[] };
    const network = fixtureNetwork("denied", CONTEXT) as Network;

    expect(manifest.allowed_peers).toEqual([]);
    expect(network.tools[0].tools).toContain(CONTEXT.deniedNetworkUrl);
  });

  test("every manifest keeps the peer policy closed and the BYOK router separate", () => {
    const manifest = fixtureManifest("ok", CONTEXT) as { peer_policy: { mode: string }; llm_router: { base_url: string; byok_router: string } };

    expect(manifest.peer_policy.mode).toBe("closed");
    expect(manifest.llm_router.byok_router).not.toBe(manifest.llm_router.base_url);
  });

  test("serves the three files of a fixture and nothing else", () => {
    expect(fixtureFile(["ok", "agent-manifest.json"], CONTEXT)).not.toBeNull();
    expect(fixtureFile(["ok", "conformance_ok.network.json"], CONTEXT)).not.toBeNull();
    expect(fixtureFile(["ok", "links.json"], CONTEXT)).not.toBeNull();
    expect(fixtureFile(["ok", "secrets.json"], CONTEXT)).toBeNull();
    expect(fixtureFile(["nope", "agent-manifest.json"], CONTEXT)).toBeNull();
    expect(fixtureFile(["ok"], CONTEXT)).toBeNull();
  });
});
