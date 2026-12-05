// The four reads. The page registers them as its own actions, and the bridge registers
// the same definitions for the partner sites it lists, so the network's instructions fit both.

import { CareersClient } from "./careers-client.js";
import { SHARED_FIELD_SCHEMA } from "./shared-fields.js";

const ROLE_SLUG_FIELD = {
  type: "string",
  minLength: 1,
  maxLength: 96,
  description: "Role slug from search_roles, such as senior-frontend-engineer.",
};

function companyFacts() {
  return {
    name: "get_company_facts",
    description: "Read the company's name, tagline, remote work policy, whether it sponsors visas at all, how many roles are open, and links to its careers pages. Changes nothing. Call it for company questions and before giving any link.",
    effect: "read",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    execute: () => CareersClient.companyFacts(),
  };
}

function searchRoles() {
  return {
    name: "search_roles",
    description: "List open roles with slug, title, team, location, remote, salary range, currency, visa sponsorship, seniority, required skills and page link. All filters are optional. Changes nothing. Call it again in each turn that needs roles.",
    effect: "read",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        query: { type: "string", maxLength: 80, description: "One word or phrase to match in title, team, location or skills, such as React." },
        remote: { type: "boolean", description: "True for remote roles only, false for on-site or hybrid only." },
        visa_sponsorship: { type: "boolean", description: "True for roles that sponsor visas only." },
        min_salary: { type: "integer", minimum: 0, maximum: 1000000, description: "Keep roles whose top of range is at least this much per year." },
      },
    },
    execute: (args) => CareersClient.searchRoles(args),
  };
}

function role() {
  return {
    name: "get_role",
    description: "Read one role in full: description, required and nice-to-have skills, salary range, location, remote, visa sponsorship and page link. Changes nothing.",
    effect: "read",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["role_slug"],
      properties: { role_slug: ROLE_SLUG_FIELD },
    },
    execute: (args) => CareersClient.role(args.role_slug),
  };
}

function checkFit() {
  return {
    name: "check_fit",
    description: "Score how well a candidate fits the open roles, or one role when role_slug is given: score 0-100, matched skills, gaps and notes such as no visa sponsorship. The site works the score out; never change it. Send only skills, years, location and visa need, never a name, email or phone number. Changes nothing.",
    effect: "read",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["skills", "years", "needs_visa"],
      properties: {
        ...SHARED_FIELD_SCHEMA,
        role_slug: { ...ROLE_SLUG_FIELD, description: "Optional. Score only this role." },
        limit: { type: "integer", minimum: 1, maximum: 8, description: "How many roles to return, best first. Default 5." },
      },
    },
    execute: (args) => CareersClient.checkFit(args),
  };
}

/**
 * Build the read action definitions.
 *
 * :param extra: Fields to add to every definition, such as availability and callerOrigins.
 * :return: The list of definitions.
 */
export function readActions(extra = {}) {
  return [companyFacts(), searchRoles(), role(), checkFit()].map((definition) => ({ ...definition, ...extra }));
}
