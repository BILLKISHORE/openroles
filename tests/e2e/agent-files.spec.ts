import { expect, test } from "@playwright/test";

import { SITES } from "./support";

const NETWORKS = {
  scout: "openroles_scout",
  northwind: "northwind_careers",
  kestrel: "kestrel_careers",
  brightline: "brightline_careers",
} as const;

for (const [site, origin] of Object.entries(SITES)) {
  const network = NETWORKS[site as keyof typeof NETWORKS];

  test(`${site} publishes its manifest and a two-agent network with open CORS`, async ({ request }) => {
    const manifestResponse = await request.get(`${origin}/agent-manifest.json`);
    const manifest = await manifestResponse.json();

    expect(manifestResponse.headers()["access-control-allow-origin"]).toBe("*");
    expect(manifest.networks[0].name).toBe(network);
    expect(manifest.peer_policy.mode).toBe("closed");
    expect(manifest.llm_router.byok_router).not.toBe(manifest.llm_router.base_url);

    const networkResponse = await request.get(`${origin}/${network}.network.json`);
    const definition = await networkResponse.json();

    expect(networkResponse.headers()["access-control-allow-origin"]).toBe("*");
    expect(definition.tools).toHaveLength(2);
    expect(definition.tools.map((agent: { name: string }) => agent.name)).toContain(manifest.networks[0].front_man);
  });

  test(`${site} serves a frameable bridge and never another site's files`, async ({ request }) => {
    const bridge = await request.get(`${origin}/bridge/action-bridge.html`);

    expect(bridge.status()).toBe(200);
    expect(bridge.headers()["x-frame-options"]).toBeUndefined();
    expect(bridge.headers()["content-security-policy"] ?? "").not.toContain("frame-ancestors");

    const other = site === "kestrel" ? NETWORKS.northwind : NETWORKS.kestrel;
    expect((await request.get(`${origin}/${other}.network.json`)).status()).toBe(404);
  });
}

test("a page sends a nonce-based content security policy that blocks framing", async ({ request }) => {
  const response = await request.get(`${SITES.northwind}/`);
  const csp = response.headers()["content-security-policy"];

  expect(csp).toMatch(/script-src 'self' 'nonce-[^']+' 'strict-dynamic'/);
  expect(csp).toContain("frame-ancestors 'none'");
});

test("scout allows exactly the three company origins as peers", async ({ request }) => {
  const manifest = await (await request.get(`${SITES.scout}/agent-manifest.json`)).json();

  expect([...manifest.allowed_peers].sort()).toEqual([SITES.northwind, SITES.kestrel, SITES.brightline].sort());
});
