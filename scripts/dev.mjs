// Start the API and the four sites for local development.
//
// Usage: pnpm dev            development servers with reload
//        pnpm start:prod     one production build, served as the four sites
// Reads .env at the repo root, or .env.example when there is no .env yet.
// Each site is the same Next.js app with a different SITE_ID, host, port and build folder.

import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SITES = [
  { id: "scout", originVar: "ORIGIN_SCOUT" },
  { id: "northwind", originVar: "ORIGIN_NORTHWIND" },
  { id: "kestrel", originVar: "ORIGIN_KESTREL" },
  { id: "brightline", originVar: "ORIGIN_BRIGHTLINE" },
];

function loadEnv() {
  const file = [".env", ".env.example"].map((name) => path.join(ROOT, name)).find(existsSync);
  if (!file) {
    throw new Error("No .env or .env.example at the repo root.");
  }
  process.loadEnvFile(file);
  return file;
}

function originOf(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not set. See .env.example.`);
  }
  return new URL(value);
}

function start(label, command, args, options) {
  const child = spawn(command, args, { stdio: ["ignore", "pipe", "pipe"], ...options });
  const prefix = `[${label}] `;
  for (const stream of [child.stdout, child.stderr]) {
    stream.setEncoding("utf8");
    stream.on("data", (chunk) => {
      for (const line of chunk.split("\n")) {
        if (line.trim()) process.stdout.write(`${prefix}${line}\n`);
      }
    });
  }
  child.on("exit", (code) => {
    process.stdout.write(`${prefix}exited with code ${code}\n`);
    shutdown(code ?? 1);
  });
  return child;
}

const children = [];
let stopping = false;

function shutdown(code) {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill("SIGTERM");
  process.exitCode = code;
}

const envFile = loadEnv();
process.stdout.write(`Using ${path.relative(ROOT, envFile)}\n`);

// The sites need their agent files before the first request.
const built = spawnSync(process.execPath, [path.join(ROOT, "scripts", "build-agents.mjs")], { stdio: "inherit", env: process.env });
if (built.status !== 0) {
  throw new Error("The agent files did not build. See the errors above.");
}

const isProd = process.argv.includes("--prod");
const PROD_DIST = ".next-prod";
if (isProd) {
  // One build serves every site: SITE_ID is read per request, not at build time.
  const build = spawnSync("pnpm", ["exec", "next", "build"], {
    cwd: path.join(ROOT, "apps/web"),
    stdio: "inherit",
    env: { ...process.env, SITE_ID: "scout", NEXT_DIST_DIR: PROD_DIST },
  });
  if (build.status !== 0) {
    throw new Error("The production build failed. See the errors above.");
  }
}

const api = originOf("API_ORIGIN");
children.push(start("api", "uv", [
  "run", "uvicorn", "app.main:app", "--factory", ...(isProd ? [] : ["--reload"]), "--host", api.hostname, "--port", api.port,
], { cwd: path.join(ROOT, "apps/api"), env: process.env }));

for (const site of SITES) {
  const origin = originOf(site.originVar);
  // URL.hostname keeps the brackets of an IPv6 address; next dev wants it bare.
  const host = origin.hostname.replace(/^\[|\]$/g, "");
  children.push(start(site.id, "pnpm", [
    "exec", "next", isProd ? "start" : "dev", "--hostname", host, "--port", origin.port,
  ], {
    cwd: path.join(ROOT, "apps/web"),
    env: { ...process.env, SITE_ID: site.id, NEXT_DIST_DIR: isProd ? PROD_DIST : `.next-${site.id}` },
  }));
  process.stdout.write(`${site.id}: ${origin.origin}\n`);
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));
