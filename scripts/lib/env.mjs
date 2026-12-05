// Shared helpers for the repo's Node scripts: locate the repo, load env, read site data.

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
export const WEB = path.join(ROOT, "apps", "web");

/**
 * Load .env from the repo root, or .env.example when there is no .env. Variables that
 * are already set, such as build arguments in a container, win.
 *
 * :return: The file that was loaded, or null when neither exists.
 */
export function loadEnv() {
  const file = [".env", ".env.example"].map((name) => path.join(ROOT, name)).find(existsSync);
  if (!file) return null;
  const before = { ...process.env };
  process.loadEnvFile(file);
  Object.assign(process.env, before);
  return file;
}

/**
 * Read a required env var that must be a bare origin.
 *
 * :param name: The variable name.
 * :return: The origin.
 * :raises Error: When it is missing or has a path, query or fragment.
 */
export function originFromEnv(name) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set. See .env.example.`);
  const url = new URL(value);
  if (url.origin !== value) {
    throw new Error(`${name} must be an origin (scheme, host and port only). Got "${value}".`);
  }
  return value;
}

/**
 * Read the site data shared with the Next.js app.
 *
 * :return: A list of sites, each with its id and its origin from the environment.
 */
export function readSites() {
  const data = JSON.parse(readFileSync(path.join(WEB, "agents", "sites.json"), "utf8"));
  return Object.entries(data).map(([id, site]) => ({ id, ...site, origin: originFromEnv(site.originEnvVar) }));
}
