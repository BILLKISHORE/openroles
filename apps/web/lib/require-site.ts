import { notFound } from "next/navigation";

import { currentSite } from "./current-site";
import type { SiteConfig, SiteKind } from "./site";

/** The current site, or a 404 when the page belongs to the other kind of site. */
export async function requireSiteKind(kind: SiteKind): Promise<SiteConfig> {
  const site = await currentSite();
  if (site.kind !== kind) {
    notFound();
  }
  return site;
}
