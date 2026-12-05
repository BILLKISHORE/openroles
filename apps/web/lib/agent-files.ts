/** The internal route that serves a site's agent files (app/agent-file/[...path]/route.ts). */
export const AGENT_FILE_ROUTE = "/agent-file";

const ROOT_FILES = /^\/(agent-manifest\.json|links\.json|agent-mcp\.json|[a-z0-9_]+\.network\.json|[a-z0-9_]+\.hocon)$/;
const FOLDERS = ["/.well-known/", "/bridge/", "/agent/"] as const;
/** Other sites' browsers read these, so they get Access-Control-Allow-Origin: *. */
const PUBLIC_FILES = /^\/(agent-manifest\.json|links\.json|agent-mcp\.json|[a-z0-9_]+\.network\.json|\.well-known\/[a-z0-9_-]+\.json|bridge\/.+)$/;
const SAFE_PATH = /^(\/[A-Za-z0-9._-]+)+$/;

const CONTENT_TYPES: Readonly<Record<string, string>> = {
  ".json": "application/json; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".hocon": "text/plain; charset=utf-8",
};

export type AgentFileKind = "bridge" | "public" | "module";

export interface AgentFile {
  /** The path of the file below the site's own agent folder, with a leading slash. */
  readonly path: string;
  readonly kind: AgentFileKind;
  readonly contentType: string;
}

/**
 * Decide whether a request path at the site base names one of the site's agent files.
 *
 * The spec puts agent-manifest.json at the site base, and the manifest's relative paths
 * resolve against it. The four sites share one app, so each site's files live in their
 * own folder and are served at the base.
 */
export function agentFileFor(pathname: string): AgentFile | null {
  if (!SAFE_PATH.test(pathname) || pathname.split("/").some((part) => part === ".." || part === ".")) {
    return null;
  }
  const isAgentPath = ROOT_FILES.test(pathname) || FOLDERS.some((folder) => pathname.startsWith(folder));
  const extension = pathname.slice(pathname.lastIndexOf("."));
  const contentType = CONTENT_TYPES[extension];
  if (!isAgentPath || !contentType) {
    return null;
  }
  let kind: AgentFileKind = "module";
  if (pathname.startsWith("/bridge/")) {
    kind = "bridge";
  } else if (PUBLIC_FILES.test(pathname)) {
    kind = "public";
  }
  return { path: pathname, kind, contentType };
}
