import { expect, test } from "@playwright/test";

import { SITES } from "./support";

const CHECK_IDS = [
  "publication",
  "inference",
  "internal-and-action",
  "peer-load",
  "key-isolation",
  "private-context",
  "visible-errors",
];

test("all seven spec section 6 checks pass live on the conformance page", async ({ page }) => {
  // Check 4 asks the visitor to allow the second origin.
  page.on("dialog", (dialog) => void dialog.accept());
  await page.goto(`${SITES.scout}/conformance`);

  await page.getByRole("button", { name: "Run all seven checks" }).click();

  for (const id of CHECK_IDS) {
    await expect(page.getByTestId(`check-${id}`)).toHaveAttribute("data-status", "passed", { timeout: 60_000 });
  }
  await expect(page.getByTestId("conformance-summary")).toHaveText("7 of 7 run checks passed.");
  await expect(page.getByTestId("check-visible-errors")).toContainText("already in this request's call chain");
  await expect(page.getByTestId("check-private-context")).toContainText("Private fields that reached the peer network: years.");
});

test("declining the consent prompt fails the peer check without contacting the peer", async ({ page }) => {
  page.on("dialog", (dialog) => void dialog.dismiss());
  const peerRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().startsWith(SITES.kestrel)) peerRequests.push(request.url());
  });
  await page.goto(`${SITES.scout}/conformance`);

  await page.getByRole("button", { name: "Run check 4" }).click();

  await expect(page.getByTestId("check-peer-load")).toHaveAttribute("data-status", "failed", { timeout: 60_000 });
  await expect(page.getByTestId("check-peer-load")).toContainText("decline");
  expect(peerRequests).toEqual([]);
});

test("the broken fixture networks are published as real files", async ({ request }) => {
  const manifest = await (await request.get(`${SITES.scout}/conformance/fixtures/denied/agent-manifest.json`)).json();

  expect(manifest.allowed_peers).toEqual([]);
  expect((await request.get(`${SITES.northwind}/conformance/fixtures/ok/agent-manifest.json`)).status()).toBe(404);
});
