import { type NextRequest, NextResponse } from "next/server";

import { AGENT_FILE_ROUTE, agentFileFor } from "@/lib/agent-files";
import { pageCsp } from "@/lib/csp";
import { type SiteId, getSite, parseSiteId, resolveOrigins } from "@/lib/site";

const SANDBOX_WORKER = "/runtime/sandbox-worker.js";
const SANDBOX_WORKER_CSP = "default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'";

function apiOrigin(): string {
  const value = process.env.API_ORIGIN;
  if (!value) {
    throw new Error("API_ORIGIN is not set.");
  }
  return value;
}

/** The paid router's origin, when it is not the API itself (LLM_ROUTER_URL, used by tests). */
function routerOrigins(): string[] {
  const router = process.env.LLM_ROUTER_URL;
  return router ? [new URL(router).origin] : [];
}

function partnerOrigins(siteId: SiteId): string[] {
  if (getSite(siteId).kind !== "scout") {
    return [];
  }
  const origins = resolveOrigins(process.env);
  return Object.entries(origins)
    .filter(([id]) => id !== siteId)
    .map(([, origin]) => origin);
}

function withCommonHeaders(response: NextResponse): NextResponse {
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  if (process.env.NODE_ENV === "production") {
    response.headers.set("Strict-Transport-Security", "max-age=31536000");
  }
  return response;
}

function serveAgentFile(request: NextRequest, filePath: string): NextResponse {
  const url = request.nextUrl.clone();
  url.pathname = `${AGENT_FILE_ROUTE}${filePath}`;
  // The route handler sets the content type, CORS and bridge headers.
  return NextResponse.rewrite(url);
}

function servePage(request: NextRequest, siteId: SiteId): NextResponse {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = pageCsp({
    nonce,
    isDev: process.env.NODE_ENV === "development",
    apiOrigin: apiOrigin(),
    partnerOrigins: partnerOrigins(siteId),
    extraConnectOrigins: routerOrigins(),
  });
  const headers = new Headers(request.headers);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", csp);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", csp);
  return withCommonHeaders(response);
}

export function proxy(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;
  const siteId = parseSiteId(process.env.SITE_ID);

  // The agent-file route answers for itself, also when a rewrite sends a request there.
  if (pathname.startsWith(`${AGENT_FILE_ROUTE}/`)) {
    return NextResponse.next();
  }
  if (pathname === SANDBOX_WORKER) {
    const response = NextResponse.next();
    response.headers.set("Content-Security-Policy", SANDBOX_WORKER_CSP);
    return withCommonHeaders(response);
  }
  const agentFile = agentFileFor(pathname);
  if (agentFile) {
    return serveAgentFile(request, agentFile.path);
  }
  if (pathname.startsWith("/runtime/") || pathname.startsWith("/assistant/")) {
    return withCommonHeaders(NextResponse.next());
  }
  return servePage(request, siteId);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
