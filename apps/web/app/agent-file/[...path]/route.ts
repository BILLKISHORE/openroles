import { readFile } from "node:fs/promises";
import path from "node:path";

import { agentFileFor } from "@/lib/agent-files";
import { bridgeCsp } from "@/lib/csp";
import { parseSiteId } from "@/lib/site";

/** scripts/build-agents.mjs writes each site's agent files here. */
const AGENT_SITES_DIR = path.join(process.cwd(), "agent-sites");

interface RouteContext {
  params: Promise<{ path: string[] }>;
}

function notFound(): Response {
  return new Response("Not found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
}

/**
 * Serve one agent file of the site this process runs as (SITE_ID).
 *
 * proxy.ts rewrites the spec's paths at the site base, such as /agent-manifest.json, to
 * this route. Only the current site's folder is ever read, so one site cannot serve
 * another site's files.
 */
export async function GET(_request: Request, context: RouteContext): Promise<Response> {
  const siteId = parseSiteId(process.env.SITE_ID);
  const file = agentFileFor(`/${(await context.params).path.join("/")}`);
  if (!file) {
    return notFound();
  }
  const siteDir = path.join(AGENT_SITES_DIR, siteId);
  const target = path.join(siteDir, file.path);
  if (!target.startsWith(`${siteDir}${path.sep}`)) {
    return notFound();
  }
  let body: Buffer;
  try {
    body = await readFile(target);
  } catch {
    return notFound();
  }
  const headers = new Headers({
    "Content-Type": file.contentType,
    "Cache-Control": "no-cache",
    "X-Content-Type-Options": "nosniff",
  });
  if (file.kind === "public" || file.kind === "bridge") {
    headers.set("Access-Control-Allow-Origin", "*");
  }
  if (file.kind === "bridge") {
    // Partner sites frame this page, so it gets no frame-ancestors and no X-Frame-Options.
    headers.set("Content-Security-Policy", bridgeCsp(process.env.API_ORIGIN ?? "'none'"));
  }
  return new Response(new Uint8Array(body), { headers });
}
