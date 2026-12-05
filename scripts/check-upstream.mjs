// Check that the copied runtime and the vendored build tools still match the upstream clone.
//
// Usage: node scripts/check-upstream.mjs [path to agentic-web clone]
// Exits with code 1 when a file differs, is missing, or was added.

import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const UPSTREAM = path.resolve(process.argv[2] || path.join(ROOT, "..", "agentic-web"));
const SKILL = path.join(UPSTREAM, "skills", "agentify-website");
const PAIRS = [
  { ours: "apps/web/public/runtime", theirs: path.join(SKILL, "runtime") },
  { ours: "vendor/agentify-website/scripts", theirs: path.join(SKILL, "scripts") },
  { ours: "vendor/agentify-website/templates", theirs: path.join(SKILL, "templates") },
];

async function hashes(dir) {
  const result = new Map();
  for (const entry of await readdir(dir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const file = path.join(entry.parentPath, entry.name);
    const digest = createHash("sha256").update(await readFile(file)).digest("hex");
    result.set(path.relative(dir, file), digest);
  }
  return result;
}

if (!existsSync(SKILL)) {
  console.error(`ERROR: no upstream clone at ${UPSTREAM}. Clone it or pass its path.`);
  process.exit(1);
}

let problems = 0;
for (const pair of PAIRS) {
  const ours = await hashes(path.join(ROOT, pair.ours));
  const theirs = await hashes(pair.theirs);
  for (const [file, digest] of theirs) {
    if (!ours.has(file)) {
      console.error(`ERROR: ${pair.ours}/${file} is missing.`);
      problems += 1;
    } else if (ours.get(file) !== digest) {
      console.error(`ERROR: ${pair.ours}/${file} differs from upstream.`);
      problems += 1;
    }
  }
  for (const file of ours.keys()) {
    if (!theirs.has(file)) {
      console.error(`ERROR: ${pair.ours}/${file} is not in upstream.`);
      problems += 1;
    }
  }
  console.log(`${pair.ours}: ${ours.size} files checked`);
}
if (problems) {
  process.exit(1);
}
console.log("OK: runtime and vendored tools match upstream.");
