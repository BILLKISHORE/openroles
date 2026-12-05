import { connection } from "next/server";

import { type SiteConfig, getSite, parseSiteId } from "./site";

/**
 * The site this server process renders, from the SITE_ID env var.
 *
 * Awaiting connection() makes the read happen per request, so one image can serve any
 * of the four sites depending on the SITE_ID it is started with.
 */
export async function currentSite(): Promise<SiteConfig> {
  await connection();
  return getSite(parseSiteId(process.env.SITE_ID));
}
