import { type Locator, type Page, expect } from "@playwright/test";

export const SITES = {
  scout: "http://localhost:3000",
  northwind: "http://127.0.0.1:3001",
  kestrel: "http://127.0.0.1:3002",
  brightline: "http://127.0.0.1:3003",
} as const;

export const ROUTER = "http://127.0.0.1:8787";

/** Details that must never reach a model or another site through Scout. */
export const PRIVATE = {
  name: "Asha Privatename",
  email: "asha.private@example.com",
  phone: "+91 98765 43210",
} as const;

export interface RouterRequest {
  origin: string | null;
  path: string;
  hasAuthorization: boolean;
  authorization: string | null;
  agent: string;
  body: unknown;
}

export async function routerRequests(page: Page): Promise<RouterRequest[]> {
  return (await (await page.request.get(`${ROUTER}/__requests`)).json()) as RouterRequest[];
}

export async function forgetRouterRequests(page: Page): Promise<void> {
  await page.request.delete(`${ROUTER}/__requests`);
}

/** Wait until the browser runtime has booted in the page's assistant section. */
export async function assistantReady(page: Page): Promise<void> {
  await expect(page.locator("#assistant-status")).toHaveAttribute("data-state", "ready");
  await expect(page.locator("#ns-input")).toBeVisible();
}

export async function say(page: Page, text: string): Promise<void> {
  const input = page.locator("#ns-input");
  await input.fill(text);
  await input.press("Enter");
}

export function consentCard(page: Page, company: string): Locator {
  return page.locator("#ns-msgs .ns-consent").filter({ hasText: `Contact ${company} on your behalf?` }).last();
}

export async function allow(page: Page, company: string): Promise<Locator> {
  const card = consentCard(page, company);
  await expect(card).toBeVisible();
  await card.getByRole("button", { name: "Allow", exact: true }).click();
  return card;
}

export function lastReply(page: Page): Locator {
  return page.locator("#ns-msgs .ns-msg.bot").last();
}
