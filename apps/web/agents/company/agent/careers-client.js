// Calls this company's careers API. The page's own actions and the bridge's shared
// actions both use it, so they follow one set of rules.

import { SITE } from "./site-config.js";

const ROLE_SLUG = /^[a-z0-9][a-z0-9-]{0,95}$/;

/**
 * Thrown when the API could not be reached or answered with a server error. The runtime
 * reports a thrown error as an unknown outcome, which the agent must not retry.
 */
export class CareersApiError extends Error {}

/**
 * Send one request to this company's careers API.
 *
 * :param path: The path below /api/companies/<slug>, such as "/roles".
 * :param options: Optional method and JSON body.
 * :return: The API's data, or {ok: false, reason} when the API refused the request.
 * :raises CareersApiError: When the API is unreachable or fails.
 */
async function request(path, options = {}) {
  const url = `${SITE.apiOrigin}/api/companies/${SITE.slug}${path}`;
  let response;
  try {
    response = await fetch(url, {
      method: options.method || "GET",
      headers: options.body ? { "Content-Type": "application/json" } : undefined,
      body: options.body ? JSON.stringify(options.body) : undefined,
      credentials: "omit",
    });
  } catch (error) {
    throw new CareersApiError(`The careers service could not be reached (${error.message}).`);
  }
  let payload = null;
  try {
    payload = await response.json();
  } catch {
    throw new CareersApiError(`The careers service answered ${response.status} with no readable body.`);
  }
  if (response.status >= 500) {
    throw new CareersApiError(payload?.error || `The careers service answered ${response.status}.`);
  }
  if (!response.ok || payload?.success === false) {
    return { ok: false, reason: payload?.error || `The careers service refused the request (${response.status}).` };
  }
  return payload.meta ? { ...payload.meta, items: payload.data } : payload.data;
}

function query(filters) {
  const params = new URLSearchParams();
  if (filters.query) params.set("query", filters.query);
  if (typeof filters.remote === "boolean") params.set("remote", String(filters.remote));
  if (typeof filters.visa_sponsorship === "boolean") params.set("visa", String(filters.visa_sponsorship));
  if (Number.isInteger(filters.min_salary)) params.set("min_salary", String(filters.min_salary));
  const text = params.toString();
  return text ? `?${text}` : "";
}

function badSlug(roleSlug) {
  return ROLE_SLUG.test(roleSlug || "")
    ? null
    : { ok: false, reason: "That is not a role slug. Use a slug from search_roles.", field: "role_slug" };
}

export const CareersClient = {
  async companyFacts() {
    const facts = await request("");
    if (facts.ok === false) return facts;
    return { ...facts, careers_page: `${SITE.origin}/`, roles_page: `${SITE.origin}/roles` };
  },

  async searchRoles(filters = {}) {
    const result = await request(`/roles${query(filters)}`);
    if (result.ok === false) return result;
    const roles = result.items.map((role) => ({ ...role, page: `${SITE.origin}/roles/${role.slug}` }));
    return { total: result.total, roles };
  },

  async role(roleSlug) {
    const refusal = badSlug(roleSlug);
    if (refusal) return refusal;
    const role = await request(`/roles/${roleSlug}`);
    if (role.ok === false) return role;
    return { ...role, page: `${SITE.origin}/roles/${role.slug}` };
  },

  async checkFit(profile) {
    if (profile.role_slug !== undefined) {
      const refusal = badSlug(profile.role_slug);
      if (refusal) return refusal;
    }
    const result = await request("/fit-check", {
      method: "POST",
      body: { location: "", ...profile },
    });
    if (result.ok === false) return result;
    return { results: Array.isArray(result) ? result : result.items };
  },

  /**
   * Submit an application. The API treats a repeated request_id as the same application
   * and returns the first receipt, so a retry with the same id cannot apply twice.
   */
  async apply(application) {
    return request("/applications", { method: "POST", body: application });
  },
};
