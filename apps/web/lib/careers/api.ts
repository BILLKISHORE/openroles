import "server-only";

import { roleFiltersToQuery } from "./format";
import type { ApiEnvelope, Company, RoleDetail, RoleFilters, RoleSummary } from "./types";

const TIMEOUT_MS = 8000;

/** The careers API could not be reached or failed. Pages show their error state. */
export class CareersUnavailableError extends Error {}

function apiOrigin(): string {
  const origin = process.env.API_ORIGIN;
  if (!origin) {
    throw new CareersUnavailableError("API_ORIGIN is not set.");
  }
  return origin;
}

async function get<T>(path: string): Promise<ApiEnvelope<T> | null> {
  let response: Response;
  try {
    response = await fetch(`${apiOrigin()}${path}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error: unknown) {
    const reason = error instanceof Error ? error.message : "unknown error";
    throw new CareersUnavailableError(`The careers service could not be reached: ${reason}`);
  }
  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new CareersUnavailableError(`The careers service answered ${response.status}.`);
  }
  return (await response.json()) as ApiEnvelope<T>;
}

export async function fetchCompany(slug: string): Promise<Company | null> {
  return (await get<Company>(`/api/companies/${slug}`))?.data ?? null;
}

export async function fetchRoles(slug: string, filters: RoleFilters = {}): Promise<RoleSummary[]> {
  const envelope = await get<RoleSummary[]>(`/api/companies/${slug}/roles${roleFiltersToQuery(filters)}`);
  return envelope?.data ?? [];
}

export async function fetchRole(slug: string, roleSlug: string): Promise<RoleDetail | null> {
  if (!/^[a-z0-9][a-z0-9-]{0,95}$/.test(roleSlug)) {
    return null;
  }
  return (await get<RoleDetail>(`/api/companies/${slug}/roles/${roleSlug}`))?.data ?? null;
}
