import type { MetadataRoute } from "next";

import { CareersUnavailableError, fetchRoles } from "@/lib/careers/api";
import { currentOrigin, currentSite } from "@/lib/current-site";

const SCOUT_PATHS = ["/", "/ask", "/profile", "/shortlist", "/how-it-works", "/conformance"] as const;
const COMPANY_PATHS = ["/", "/roles"] as const;

/** Role pages for a company site. The fixed pages are still listed when the careers service is down. */
async function rolePaths(companySlug: string): Promise<string[]> {
  try {
    const roles = await fetchRoles(companySlug);
    return roles.map((role) => `/roles/${role.slug}`);
  } catch (error: unknown) {
    if (error instanceof CareersUnavailableError) {
      console.error(`sitemap: role pages left out. ${error.message}`);
      return [];
    }
    throw error;
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [site, origin] = await Promise.all([currentSite(), currentOrigin()]);
  const paths =
    site.kind === "scout" ? [...SCOUT_PATHS] : [...COMPANY_PATHS, ...(await rolePaths(site.id))];
  return paths.map((path) => ({ url: `${origin}${path}` }));
}
