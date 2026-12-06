import { SITE_IDS, getSite, resolveOrigins } from "./site";

export interface CompanyLink {
  name: string;
  origin: string;
  /** The company's own colour, to mark its row on Scout. */
  color: string;
}

/** The company sites, with their origins from the environment. Server-side only. */
export function companyLinks(env: Readonly<Record<string, string | undefined>>): CompanyLink[] {
  const origins = resolveOrigins(env);
  return SITE_IDS.filter((id) => getSite(id).kind === "company").map((id) => ({
    name: getSite(id).shortName,
    origin: origins[id],
    color: getSite(id).accent.light,
  }));
}
