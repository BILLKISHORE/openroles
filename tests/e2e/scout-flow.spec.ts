import { expect, test } from "@playwright/test";

import { PRIVATE, SITES, allow, assistantReady, consentCard, forgetRouterRequests, lastReply, routerRequests, say } from "./support";

const API = "http://localhost:8000";
const QUESTION = "Remote React roles that sponsor visas, above $80k";

test.describe.configure({ mode: "serial" });

test("candidate fills a profile, compares roles across three companies and applies in the company's window", async ({ page }) => {
  await forgetRouterRequests(page);
  const companyRequestsBeforeConsent: string[] = [];
  let hasAllowedAny = false;
  // Every request from any page, frame or window in this browser, to a company or the API.
  const outbound: { url: string; body: string }[] = [];
  page.context().on("request", (request) => {
    const url = request.url();
    const isCompany = [SITES.northwind, SITES.kestrel, SITES.brightline].some((origin) => url.startsWith(origin));
    if (isCompany && !hasAllowedAny) companyRequestsBeforeConsent.push(url);
    if (isCompany || url.startsWith(API)) outbound.push({ url, body: request.postData() ?? "" });
  });

  // Profile: shareable and private fields, typed by hand.
  await page.goto(`${SITES.scout}/profile`);
  await page.getByLabel("Skills").fill("React, TypeScript, Node.js");
  await page.getByLabel("Years of experience").fill("5");
  await page.getByLabel("Location").fill("Chennai, India");
  await page.getByLabel("I need visa sponsorship").check();
  await page.getByLabel("Name").fill(PRIVATE.name);
  await page.getByLabel("Email").fill(PRIVATE.email);
  await page.getByLabel("Phone").fill(PRIVATE.phone);
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText("Profile saved in this browser.")).toBeVisible();

  // Ask: one consent card per company, nothing fetched from a company before the first Allow.
  await page.goto(`${SITES.scout}/ask`);
  await assistantReady(page);
  await expect(page.getByTestId("comparison-empty")).toBeVisible();
  await say(page, QUESTION);

  const firstCard = consentCard(page, "Northwind Labs");
  await expect(firstCard).toBeVisible();
  await expect(firstCard).toContainText("127.0.0.1:3001");
  await expect(firstCard).toContainText("React, TypeScript, Node.js");
  await expect(firstCard).not.toContainText(PRIVATE.name);
  expect(companyRequestsBeforeConsent).toEqual([]);

  hasAllowedAny = true;
  await allow(page, "Northwind Labs");
  await allow(page, "Kestrel Health");
  await allow(page, "Brightline Fintech");

  // Comparison table, filled from the companies' own answers.
  const table = page.getByTestId("comparison-table");
  await expect(table).toBeVisible();
  const kestrelRow = table.locator("tbody tr").filter({ hasText: "senior-react-engineer" });
  await expect(kestrelRow).toContainText("Kestrel Health");
  await expect(kestrelRow).toContainText("$120,000 to $155,000");
  await expect(table.locator("tbody tr").filter({ hasText: "Brightline" })).toHaveCount(0);
  await expect(lastReply(page)).toContainText("Best match");

  // Apply: a new message, a new consent card, then the company's own window.
  await say(page, "Apply to senior-react-engineer at Kestrel");
  await allow(page, "Kestrel Health");
  const popupPromise = page.waitForEvent("popup");
  await page.locator("#ns-msgs").getByRole("button", { name: /open/i }).last().click();
  const popup = await popupPromise;
  await popup.waitForLoadState();

  expect(new URL(popup.url()).origin).toBe(SITES.kestrel);
  await expect(popup.getByRole("heading", { name: "Apply to Kestrel Health" })).toBeVisible();
  await expect(popup.getByText("Senior React Engineer")).toBeVisible();
  await expect(popup.getByText("localhost:3000")).toBeVisible();
  await expect(popup.getByText("React, TypeScript, Node.js")).toBeVisible();
  // The company window cannot know the private details: its fields start empty.
  await expect(popup.getByLabel("Full name")).toHaveValue("");

  // The company's own validation refuses a bad email before anything is sent.
  await popup.getByLabel("Full name").fill(PRIVATE.name);
  await popup.getByLabel("Email").fill("not-an-email");
  await popup.getByRole("button", { name: "Send my application to Kestrel Health" }).click();
  await expect(popup.getByText("Enter an email address")).toBeVisible();

  await popup.getByLabel("Email").fill(PRIVATE.email);
  await popup.getByRole("button", { name: "Send my application to Kestrel Health" }).click();
  await expect(popup.getByRole("heading", { name: "Application sent" })).toBeVisible();
  const reference = (await popup.locator(".application-reference").textContent()) ?? "";
  expect(reference).toMatch(/^KH-\d{6}$/);
  await popup.getByRole("button", { name: "Back to the chat" }).click();

  // Scout's chat gets the reference and nothing the candidate typed.
  await expect(lastReply(page)).toContainText(reference);
  await expect(page.locator("#ns-msgs")).not.toContainText(PRIVATE.email);

  // Privacy: every model request came from Scout, carried no key, and held no private field.
  const requests = await routerRequests(page);
  const everything = JSON.stringify(requests);
  expect(requests.length).toBeGreaterThan(8);
  expect(new Set(requests.map((request) => request.origin))).toEqual(new Set([SITES.scout]));
  expect(requests.some((request) => request.hasAuthorization)).toBe(false);
  expect(requests.map((request) => request.agent)).toEqual(expect.arrayContaining(["scout", "comparer", "careers_assistant"]));
  for (const secret of [PRIVATE.name, PRIVATE.email, "98765"]) {
    expect(everything).not.toContain(secret);
  }
  expect(everything).toContain("Chennai");

  // Peers: the only request to a company or the API that holds a private value is the one
  // application the candidate confirmed in Kestrel's own window. The phone never leaves.
  const withPrivate = outbound.filter((request) => [PRIVATE.name, PRIVATE.email, "98765"].some((secret) => `${request.url} ${request.body}`.includes(secret)));
  expect(withPrivate.map((request) => new URL(request.url).pathname)).toEqual(["/api/companies/kestrel/applications"]);
  expect(JSON.stringify(outbound)).not.toContain("98765");
  expect(outbound.some((request) => request.url.includes("/fit-check") && request.body.includes("Chennai"))).toBe(true);
});

test("declining a company contacts nothing there and the answer says so", async ({ page }) => {
  await page.goto(`${SITES.scout}/profile`);
  await page.getByLabel("Skills").fill("React, TypeScript");
  await page.getByLabel("Years of experience").fill("4");
  await page.getByRole("button", { name: "Save profile" }).click();
  const kestrelRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().startsWith(SITES.kestrel)) kestrelRequests.push(request.url());
  });

  await page.goto(`${SITES.scout}/ask`);
  await assistantReady(page);
  await say(page, QUESTION);
  await allow(page, "Northwind Labs");
  const card = consentCard(page, "Kestrel Health");
  await expect(card).toBeVisible();
  await card.getByRole("button", { name: "Decline" }).click();
  await allow(page, "Brightline Fintech");

  await expect(lastReply(page)).toContainText("kestrel");
  await expect(page.getByTestId("comparison-table").locator("tbody tr").filter({ hasText: "Kestrel" })).toHaveCount(0);
  expect(kestrelRequests).toEqual([]);
});

test("delete my data clears the profile, the comparison and the shortlist", async ({ page }) => {
  await page.goto(`${SITES.scout}/profile`);
  await page.getByLabel("Skills").fill("Go");
  await page.getByRole("button", { name: "Save profile" }).click();
  await page.getByRole("button", { name: "Delete my data" }).click();

  await expect(page.getByLabel("Skills")).toHaveValue("");
  const stored = await page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith("openroles.")));
  expect(stored).toEqual([]);
});
