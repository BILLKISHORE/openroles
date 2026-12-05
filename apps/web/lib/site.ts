import sitesData from "@/agents/sites.json";

export const SITE_IDS = ["scout", "northwind", "kestrel", "brightline"] as const;

export type SiteId = (typeof SITE_IDS)[number];

export type SiteKind = "scout" | "company";

export interface SiteAccent {
  readonly light: string;
  readonly dark: string;
}

export interface SiteConfig {
  readonly id: SiteId;
  readonly kind: SiteKind;
  readonly name: string;
  readonly shortName: string;
  readonly tagline: string;
  readonly network: string;
  readonly frontAgent: string;
  readonly accent: SiteAccent;
  readonly originEnvVar: string;
}

export const DEMO_COMPANY_LABEL = "Demo company: fictional data";

// One source of truth, shared with scripts/build-agents.mjs.
const SITES: Readonly<Record<SiteId, SiteConfig>> = Object.fromEntries(
  SITE_IDS.map((id) => [id, { id, ...(sitesData[id] as Omit<SiteConfig, "id">) }]),
) as Record<SiteId, SiteConfig>;

function isSiteId(value: string): value is SiteId {
  return (SITE_IDS as readonly string[]).includes(value);
}

export function parseSiteId(value: string | undefined): SiteId {
  const validIds = SITE_IDS.join(", ");
  if (!value) {
    throw new Error(`SITE_ID is not set. Set it to one of: ${validIds}.`);
  }
  if (!isSiteId(value)) {
    throw new Error(`SITE_ID "${value}" is not a known site. Use one of: ${validIds}.`);
  }
  return value;
}

export function getSite(id: SiteId): SiteConfig {
  return SITES[id];
}

function parseOrigin(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(`${name} is not set. Set it to this site's origin, such as https://host.example.`);
  }
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${name} must be an origin (scheme, host and port only). Got "${value}".`);
  }
  if (url.origin !== value) {
    throw new Error(`${name} must be an origin (scheme, host and port only). Got "${value}".`);
  }
  return url.origin;
}

export function resolveOrigins(
  env: Readonly<Record<string, string | undefined>>,
): Readonly<Record<SiteId, string>> {
  const entries = SITE_IDS.map((id) => {
    const name = SITES[id].originEnvVar;
    return [id, parseOrigin(name, env[name])] as const;
  });
  const seen = new Map<string, SiteId>();
  for (const [id, origin] of entries) {
    const other = seen.get(origin);
    if (other) {
      throw new Error(`Sites ${other} and ${id} share the origin ${origin}. Each site needs its own.`);
    }
    seen.set(origin, id);
  }
  return Object.fromEntries(entries) as Record<SiteId, string>;
}
