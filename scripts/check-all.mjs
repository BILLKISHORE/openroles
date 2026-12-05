// Run every upstream check for the four sites.
//
// Usage: node scripts/check-all.mjs [--skip-live]
//   1. The runtime and vendored tools still match upstream (when the clone is present).
//   2. build_network.mjs --check for every site.
//   3. check_partner.mjs for Scout calling each company, and for each site as any other
//      site sees it. These read the live URLs in the environment, so the sites must be
//      running: locally with `pnpm dev`, or deployed (set ORIGIN_* to the https URLs).

import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

import { ROOT, loadEnv, readSites } from "./lib/env.mjs";

const CHECK_PARTNER = path.join(ROOT, "vendor", "agentify-website", "scripts", "check_partner.mjs");
const skipLive = process.argv.includes("--skip-live");

function run(label, args) {
  console.log(`\n--- ${label} ---`);
  const result = spawnSync(process.execPath, args, { stdio: "inherit", cwd: ROOT });
  return result.status === 0;
}

loadEnv();
const failures = [];

if (existsSync(path.join(ROOT, "..", "agentic-web"))) {
  if (!run("upstream drift", [path.join(ROOT, "scripts", "check-upstream.mjs")])) failures.push("upstream drift");
} else {
  console.log("\n--- upstream drift: skipped, no ../agentic-web clone ---");
}

if (!run("agent files", [path.join(ROOT, "scripts", "build-agents.mjs"), "--check"])) failures.push("agent files");

if (!skipLive) {
  const sites = readSites();
  const scout = sites.find((site) => site.kind === "scout");
  for (const site of sites) {
    const url = `${site.origin}/${site.network}`;
    if (!run(`${site.id} as any site sees it`, [CHECK_PARTNER, url])) failures.push(`${site.id} public check`);
    if (site.kind === "company") {
      if (!run(`scout calling ${site.id}`, [CHECK_PARTNER, url, "--origin", scout.origin])) failures.push(`scout -> ${site.id}`);
    }
  }
}

if (failures.length) {
  console.error(`\nERROR: ${failures.length} check(s) failed: ${failures.join(", ")}`);
  process.exit(1);
}
console.log("\nOK: every check passed.");
