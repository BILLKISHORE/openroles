import { fixtureFile } from "@/lib/conformance-fixtures";
import { getSite, parseSiteId, resolveOrigins } from "@/lib/site";

interface RouteContext {
  params: Promise<{ path: string[] }>;
}

/** Serve one conformance fixture file. Only Scout has them. */
export async function GET(_request: Request, context: RouteContext): Promise<Response> {
  const siteId = parseSiteId(process.env.SITE_ID);
  if (getSite(siteId).kind !== "scout") {
    return new Response("Not found", { status: 404 });
  }
  const origins = resolveOrigins(process.env);
  const file = fixtureFile((await context.params).path, {
    origin: origins.scout,
    peerNetworkUrl: `${origins.kestrel}/${getSite("kestrel").network}`,
    deniedNetworkUrl: `${origins.northwind}/${getSite("northwind").network}`,
  });
  if (file === null) {
    return new Response("Not found", { status: 404 });
  }
  return Response.json(file, { headers: { "Cache-Control": "no-cache", "Access-Control-Allow-Origin": "*" } });
}
