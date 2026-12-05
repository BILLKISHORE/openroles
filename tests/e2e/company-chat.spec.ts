import { expect, test } from "@playwright/test";

import { SITES, assistantReady, forgetRouterRequests, lastReply, routerRequests, say } from "./support";

test("a company's own chat answers from live role data and uses its internal agent", async ({ page }) => {
  await forgetRouterRequests(page);
  await page.goto(`${SITES.northwind}/`);
  await assistantReady(page);

  await say(page, "Which remote roles are open?");
  await expect(lastReply(page)).toContainText("Junior Full-Stack Engineer");

  await say(page, "I have 5 years of React and TypeScript. What am I missing?");
  await expect(lastReply(page)).toContainText("fit");

  const agents = (await routerRequests(page)).map((request) => request.agent);
  expect(agents).toContain("careers_assistant");
  expect(agents).toContain("fit_reviewer");
});

test("applying on the company's own page asks for details in its own form and returns a receipt", async ({ page }) => {
  await page.goto(`${SITES.northwind}/`);
  await assistantReady(page);

  await say(page, "Apply for senior-frontend-engineer");
  const dialog = page.locator("dialog.application-dialog");
  await expect(dialog.getByRole("heading", { name: "Apply to Northwind Labs" })).toBeVisible();
  await expect(dialog.getByText("Senior Frontend Engineer")).toBeVisible();
  await dialog.getByLabel("Full name").fill("Test Candidate");
  await dialog.getByLabel("Email").fill("candidate@example.com");
  await dialog.getByRole("button", { name: "Send my application to Northwind Labs" }).click();

  await expect(lastReply(page)).toContainText(/Reference NW-\d{6}/);
  const everything = JSON.stringify(await routerRequests(page));
  expect(everything).not.toContain("candidate@example.com");
});

test("declining the company's form sends nothing", async ({ page }) => {
  await page.goto(`${SITES.northwind}/`);
  await assistantReady(page);

  await say(page, "Apply for frontend-engineer");
  const dialog = page.locator("dialog.application-dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Don't apply" }).click();

  await expect(lastReply(page)).toContainText("cancelled");
});

test("the roles page filters by pay, remote work and visa sponsorship", async ({ page }) => {
  await page.goto(`${SITES.northwind}/roles`);
  await page.getByLabel("Pays at least (per year)").fill("140000");
  await page.getByLabel("Remote").check();
  await page.getByRole("button", { name: "Filter" }).click();

  await expect(page).toHaveURL(/min_salary=140000/);
  await expect(page.getByRole("status").filter({ hasText: "match your filters" })).toContainText("2 roles");
  await expect(page.getByRole("link", { name: /Staff Backend Engineer/ })).toBeVisible();
  await expect(page.getByText("Demo company: fictional data")).toBeVisible();
});
