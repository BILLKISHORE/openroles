import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { SITES, assistantReady } from "./support";

const PAGES = [
  { name: "scout home", url: `${SITES.scout}/`, hasAssistant: false },
  { name: "scout profile", url: `${SITES.scout}/profile`, hasAssistant: false },
  { name: "scout ask", url: `${SITES.scout}/ask`, hasAssistant: true },
  { name: "scout shortlist", url: `${SITES.scout}/shortlist`, hasAssistant: false },
  { name: "scout how it works", url: `${SITES.scout}/how-it-works`, hasAssistant: false },
  { name: "scout conformance", url: `${SITES.scout}/conformance`, hasAssistant: false },
  { name: "company home", url: `${SITES.kestrel}/`, hasAssistant: true },
  { name: "company roles", url: `${SITES.brightline}/roles`, hasAssistant: false },
  { name: "company role", url: `${SITES.northwind}/roles/senior-frontend-engineer`, hasAssistant: false },
];

for (const colorScheme of ["light", "dark"] as const) {
  for (const target of PAGES) {
    test(`${target.name} has no WCAG A or AA violations in ${colorScheme} mode`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.goto(target.url);
      if (target.hasAssistant) {
        await assistantReady(page);
      }

      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();

      const summary = results.violations.map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(" ")).slice(0, 4).join(" | ")}`);
      expect(summary).toEqual([]);
    });
  }
}

test("pages fit a 320px phone without sideways scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  for (const target of PAGES) {
    await page.goto(target.url);
    if (target.hasAssistant) {
      await assistantReady(page);
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

    expect(overflow, target.name).toBeLessThanOrEqual(1);
  }
});
