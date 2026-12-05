import { expect, test } from "@playwright/test";

import { SITES, assistantReady, forgetRouterRequests, lastReply, routerRequests, say } from "./support";

const VISITOR_KEY = "sk-visitor-test-key-not-real";

test("a visitor's own key goes only to the BYOK router, never to the site's paid router", async ({ page }) => {
  await forgetRouterRequests(page);
  await page.goto(`${SITES.northwind}/`);
  await assistantReady(page);

  // With no key, the panel says the site pays.
  await page.locator("#agent-app").getByText("AI model settings").click();
  await expect(page.locator("#ns-in-use")).toContainText("paid for by this site, no key needed");

  // No key: the call goes to the paid router with no Authorization header.
  await say(page, "Which remote roles are open?");
  await expect(lastReply(page)).toContainText("Junior Full-Stack Engineer");
  const paid = await routerRequests(page);
  expect(paid.every((request) => request.path === "/v1/chat/completions" && !request.hasAuthorization)).toBe(true);

  // The visitor adds a key through the settings panel.
  await forgetRouterRequests(page);
  await page.locator("#ns-key").fill(VISITOR_KEY);
  await page.locator("#ns-apply").click();
  await assistantReady(page);
  await say(page, "Which remote roles are open?");
  await expect(lastReply(page)).toContainText("Junior Full-Stack Engineer");

  const own = await routerRequests(page);
  expect(own.length).toBeGreaterThan(0);
  expect(own.every((request) => request.path === "/byok/v1/chat/completions")).toBe(true);
  expect(own.every((request) => request.authorization === `Bearer ${VISITOR_KEY}`)).toBe(true);
  expect(own.some((request) => request.path === "/v1/chat/completions")).toBe(false);
  // The key is never part of what the model is sent.
  expect(JSON.stringify(own.map((request) => request.body))).not.toContain(VISITOR_KEY);

  // The visitor can delete the saved setup.
  if (!(await page.locator("#ns-key").isVisible())) {
    await page.locator("#agent-app").getByText("AI model settings").click();
  }
  await page.locator("#agent-app").getByText("Advanced settings (optional)").click();
  page.once("dialog", (dialog) => void dialog.accept());
  await page.locator("#ns-delete-profile").click();
  // The saved setup is gone from this origin's storage. Upstream documents that the open
  // tab keeps using the key until it is closed, so only the saved copy is checked here.
  await expect.poll(() => page.evaluate((key) => JSON.stringify({ ...localStorage }).includes(key), VISITOR_KEY)).toBe(false);
});

test("a model's own punctuation and symbols are shown exactly as written", async ({ page }) => {
  await page.goto(`${SITES.northwind}/`);
  await assistantReady(page);

  await say(page, "Can you negotiate a higher salary?");

  await expect(lastReply(page)).toHaveText("I cannot negotiate salary \u2013 or schedule interviews. Pay ranges are public \u2713");
  // The runtime's own decoration is gone from its labels.
  await expect(page.locator("#agent-app").getByText("AI model settings")).toHaveText("AI model settings");
});
