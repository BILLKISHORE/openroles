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
  readonly tagline: string;
  readonly network: string;
  readonly accent: SiteAccent;
  readonly originEnvVar: string;
}

export const DEMO_COMPANY_LABEL = "Demo company: fictional data";

const SITES: Readonly<Record<SiteId, SiteConfig>> = {
  scout: {
    id: "scout",
    kind: "scout",
    name: "OpenRoles Scout",
    tagline: "Ask every company's careers agent at once. No job board in the middle.",
    network: "openroles_scout",
    accent: { light: "#4338ca", dark: "#a5b4fc" },
    originEnvVar: "ORIGIN_SCOUT",
  },
  northwind: {
    id: "northwind",
    kind: "company",
    name: "Northwind Labs Careers",
    tagline: "Developer tools for teams that ship every day.",
    network: "northwind_careers",
    accent: { light: "#0f766e", dark: "#5eead4" },
    originEnvVar: "ORIGIN_NORTHWIND",
  },
  kestrel: {
    id: "kestrel",
    kind: "company",
    name: "Kestrel Health Careers",
    tagline: "Software that gives clinicians their time back.",
    network: "kestrel_careers",
    accent: { light: "#be123c", dark: "#fda4af" },
    originEnvVar: "ORIGIN_KESTREL",
  },
  brightline: {
    id: "brightline",
    kind: "company",
    name: "Brightline Fintech Careers",
    tagline: "Payments infrastructure for small businesses.",
    network: "brightline_careers",
    accent: { light: "#b45309", dark: "#fcd34d" },
    originEnvVar: "ORIGIN_BRIGHTLINE",
  },
};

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
