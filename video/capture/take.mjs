// One live take of the demo on the production sites. Writes frames and marks under the given folder.
import { createRequire } from "node:module";
import path from "node:path";
import { addCursor, startRecording, clickLikeAPerson } from "./recorder.mjs";

const require = createRequire(new URL("../../package.json", import.meta.url));
const { chromium } = require("@playwright/test");

const OUT = process.argv[2];
const SCOUT = "https://openroles-scout.51-79-254-198.sslip.io";
const KESTREL = "https://openroles-kestrel.51-79-254-198.sslip.io";
const QUESTION = "Remote React roles that sponsor visas, above $80k";
const PERSONA = { name: "Asha Rao", email: "asha.rao@example.com", phone: "+91 98765 00000" };

const wait = (page, ms) => page.waitForTimeout(ms);

async function smoothTo(page, locator, block = "center") {
  await locator.evaluate((el, b) => el.scrollIntoView({ behavior: "smooth", block: b }), block);
  await wait(page, 1100);
}
async function smoothBy(page, y, ms = 1200) {
  await page.evaluate((dy) => window.scrollBy({ top: dy, behavior: "smooth" }), y);
  await wait(page, ms);
}
async function typeInto(page, locator, text, delay = 42) {
  await clickLikeAPerson(page, locator, 150);
  await locator.pressSequentially(text, { delay });
}
async function stableText(page, locator, quietMs = 4000, maxMs = 120000) {
  const start = Date.now();
  let last = "", since = Date.now();
  while (Date.now() - start < maxMs) {
    const now = (await locator.textContent().catch(() => "")) ?? "";
    if (now !== last) { last = now; since = Date.now(); }
    else if (now && Date.now() - since > quietMs) return now;
    await wait(page, 400);
  }
  return last;
}
async function assertNotOverBudget(page) {
  const text = (await page.locator("#ns-msgs").textContent().catch(() => "")) ?? "";
  if (/LLM HTTP 4\d\d|daily budget|try again tomorrow/i.test(text)) throw new Error(`Chat reported a model error: ${text.slice(-200)}`);
}
function consentCard(page, company) {
  return page.locator("#ns-msgs .ns-consent").filter({ hasText: `Contact ${company} on your behalf?` }).last();
}
async function allow(page, company, rec) {
  const card = consentCard(page, company);
  await card.waitFor({ state: "visible", timeout: 90000 });
  rec.mark(`consent-${company}`);
  await smoothTo(page, card, "center");
  await clickLikeAPerson(page, card.getByRole("button", { name: "Allow", exact: true }), 700);
  rec.mark(`allowed-${company}`);
}

const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
await addCursor(context);
const page = await context.newPage();
page.on("dialog", (dialog) => dialog.accept());
const result = {};
let rec, popRec;

try {
  // ---- 1. Scout home
  await page.goto(SCOUT, { waitUntil: "networkidle" });
  await page.mouse.move(900, 500);
  rec = await startRecording(page, path.join(OUT, "main"));
  rec.mark("home");
  await wait(page, 2500);
  await smoothBy(page, 520, 2200);
  await smoothBy(page, 520, 2200);
  await smoothBy(page, 520, 2200);
  rec.mark("home-end");
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
  await wait(page, 1200);

  // ---- 2. Profile
  await clickLikeAPerson(page, page.getByRole("link", { name: "Start with your profile" }));
  await page.waitForURL("**/profile");
  await page.getByLabel("Skills").waitFor();
  rec.mark("profile");
  await wait(page, 900);
  await smoothTo(page, page.getByLabel("Skills"), "center");
  await typeInto(page, page.getByLabel("Skills"), "React, TypeScript, Node.js");
  await page.getByLabel("Years of experience").fill("");
  await typeInto(page, page.getByLabel("Years of experience"), "5");
  await typeInto(page, page.getByLabel("Location"), "Chennai, India");
  await clickLikeAPerson(page, page.getByLabel("I need visa sponsorship"), 200);
  rec.mark("profile-private");
  await smoothTo(page, page.getByLabel("Name"), "center");
  await typeInto(page, page.getByLabel("Name"), PERSONA.name);
  await typeInto(page, page.getByLabel("Email"), PERSONA.email);
  await typeInto(page, page.getByLabel("Phone"), PERSONA.phone);
  await wait(page, 500);
  await clickLikeAPerson(page, page.getByRole("button", { name: "Save profile" }));
  await page.getByText("Profile saved in this browser.").waitFor();
  rec.mark("profile-saved");
  await wait(page, 1500);

  // ---- 3. Ask
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
  await wait(page, 900);
  await clickLikeAPerson(page, page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Ask" }));
  await page.waitForURL("**/ask");
  await page.locator("#assistant-status[data-state='ready']").waitFor({ timeout: 60000 });
  const input = page.locator("#ns-input");
  await input.waitFor();
  rec.mark("ask");
  await wait(page, 1200);
  await smoothTo(page, input, "center");
  await typeInto(page, input, QUESTION, 48);
  rec.mark("question-typed");
  await wait(page, 600);
  await input.press("Enter");
  rec.mark("question-sent");
  await allow(page, "Northwind Labs", rec);
  await allow(page, "Kestrel Health", rec);
  await allow(page, "Brightline Fintech", rec);
  const table = page.getByTestId("comparison-table");
  await table.waitFor({ state: "visible", timeout: 120000 });
  rec.mark("table-visible");
  result.answer = await stableText(page, page.locator("#ns-msgs .ns-msg.bot:not(.ns-consent)").last());
  await assertNotOverBudget(page);
  rec.mark("answer-done");
  await smoothTo(page, page.locator("#ns-msgs .ns-msg.bot:not(.ns-consent)").last(), "end");
  await wait(page, 2500);
  await smoothTo(page, table, "center");
  rec.mark("table-shown");
  result.rows = await table.locator("tbody tr").allTextContents();
  await page.mouse.move(700, 560, { steps: 25 });
  await wait(page, 4500);

  // ---- 4. Apply in Kestrel's own window
  await smoothTo(page, input, "center");
  await typeInto(page, input, "Apply to senior-react-engineer at Kestrel", 45);
  rec.mark("apply-typed");
  await wait(page, 400);
  await input.press("Enter");
  await allow(page, "Kestrel Health", rec);
  const openButton = page.locator("#ns-msgs").getByRole("button", { name: /open/i }).last();
  await openButton.waitFor({ state: "visible", timeout: 90000 });
  await smoothTo(page, openButton, "center");
  rec.mark("open-visible");
  await wait(page, 900);
  const popupPromise = page.waitForEvent("popup");
  await clickLikeAPerson(page, openButton, 500);
  const popup = await popupPromise;
  popRec = await startRecording(popup, path.join(OUT, "popup"));
  rec.mark("popup-opened");
  popRec.mark("popup-opened");
  await popup.waitForLoadState();
  result.popupOrigin = new URL(popup.url()).origin;
  await popup.getByRole("heading", { name: "Apply to Kestrel Health" }).waitFor({ timeout: 30000 });
  await popup.mouse.move(1000, 400);
  popRec.mark("popup-form");
  await wait(popup, 3000);
  const fullName = popup.getByLabel("Full name");
  await smoothTo(popup, fullName, "center");
  await typeInto(popup, fullName, PERSONA.name);
  await typeInto(popup, popup.getByLabel("Email"), PERSONA.email);
  popRec.mark("popup-filled");
  await wait(popup, 700);
  const send = popup.getByRole("button", { name: "Send my application to Kestrel Health" });
  await smoothTo(popup, send, "center");
  await clickLikeAPerson(popup, send, 600);
  await popup.getByRole("heading", { name: "Application sent" }).waitFor({ timeout: 30000 });
  popRec.mark("popup-sent");
  result.reference = ((await popup.locator(".application-reference").textContent()) ?? "").trim();
  await wait(popup, 3500);
  const back = popup.getByRole("button", { name: "Back to the chat" });
  await clickLikeAPerson(popup, back, 400).catch(() => {});
  await wait(page, 500);
  await popRec.stop().catch(() => {});
  popRec = null;
  rec.mark("back-in-chat");
  const receipt = page.locator("#ns-msgs .ns-msg.bot:not(.ns-consent)").filter({ hasText: /KH-\d+/ }).last();
  await receipt.waitFor({ state: "visible", timeout: 90000 }).catch(() => console.error("No reply naming the reference"));
  result.afterApply = await stableText(page, receipt, 3500, 60000);
  await smoothTo(page, receipt, "start");
  rec.mark("receipt-shown");
  result.chatHasEmail = ((await page.locator("#ns-msgs").textContent()) ?? "").includes(PERSONA.email);
  await wait(page, 3500);

  // ---- 5. Conformance
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
  await wait(page, 900);
  await clickLikeAPerson(page, page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Conformance" }));
  await page.waitForURL("**/conformance");
  const runAll = page.getByRole("button", { name: /Run all seven checks/i });
  await runAll.waitFor();
  rec.mark("conformance");
  await wait(page, 1500);
  await smoothTo(page, runAll, "center");
  await clickLikeAPerson(page, runAll, 500);
  rec.mark("conformance-run");
  const start = Date.now();
  let scrolled = 0;
  while (Date.now() - start < 120000) {
    const passed = await page.getByText("Passed", { exact: true }).count();
    const failed = await page.getByText("Failed", { exact: true }).count();
    result.conformance = { passed, failed };
    if (passed + failed >= 7) break;
    if (passed > scrolled) { scrolled = passed; await smoothBy(page, 150, 500); }
    await wait(page, 400);
  }
  rec.mark("conformance-done");
  await wait(page, 1200);
  await smoothTo(page, runAll, "start");
  await wait(page, 1500);
  await smoothBy(page, 500, 2500);
  await smoothBy(page, 500, 2500);
  rec.mark("conformance-end");

  // ---- 6. A company site, for the "own website" beat
  await page.goto(KESTREL, { waitUntil: "networkidle" });
  rec.mark("kestrel-home");
  await page.mouse.move(800, 500, { steps: 10 });
  await wait(page, 2500);
  await smoothBy(page, 600, 2500);
  await smoothBy(page, 600, 2500);
  rec.mark("kestrel-end");
} catch (error) {
  result.error = String(error?.stack ?? error);
  console.error(result.error);
} finally {
  if (popRec) await popRec.stop().catch(() => {});
  if (rec) console.log(await rec.stop());
  await browser.close();
  console.log(JSON.stringify(result, null, 1));
}
