// Scout's own actions. None of them can read the candidate's name, email or phone: those
// live under a storage key this module never touches.

import { SITE } from "./site-config.js";
import { STORAGE_KEYS, readStored, writeStored } from "./storage-keys.js";

const MAX_ROWS = 12;
const MAX_SHORTLIST = 30;
const COMPANY_IDS = SITE.partners.map((partner) => partner.id);
const SHAREABLE_FIELDS = ["skills", "years", "location", "remote_preference", "needs_visa", "salary_floor"];

const COMPANY_FIELD = { type: "string", enum: COMPANY_IDS, description: "Company id from get_companies." };
const SLUG_FIELD = { type: "string", minLength: 1, maxLength: 96, description: "Role slug, as the company's assistant gave it." };
const TITLE_FIELD = { type: "string", minLength: 1, maxLength: 160, description: "Role title, as the company's assistant gave it." };

function companyName(id) {
  return SITE.partners.find((partner) => partner.id === id)?.name || id;
}

function readShareableProfile() {
  const stored = readStored(STORAGE_KEYS.shareableProfile, null);
  if (!stored || !Array.isArray(stored.skills) || stored.skills.length === 0) {
    return { has_profile: false, note: "No profile is saved. Ask the candidate to fill in the Profile page, or to say their skills, years, location and visa need." };
  }
  const profile = { has_profile: true };
  for (const field of SHAREABLE_FIELDS) {
    if (stored[field] !== undefined && stored[field] !== null && stored[field] !== "") profile[field] = stored[field];
  }
  return { ...profile, note: "These are the only profile fields you may share. The candidate's name, email, phone and CV are not available to you." };
}

function showComparison(args) {
  const rows = args.rows.map((row) => ({ ...row, company_name: companyName(row.company) }));
  writeStored(STORAGE_KEYS.comparison, { question: args.question || "", rows, shown_at: new Date().toISOString() });
  return { ok: true, shown: rows.length, where: "The comparison table on this page." };
}

function saveToShortlist(args) {
  const current = readStored(STORAGE_KEYS.shortlist, []);
  const key = `${args.company}:${args.role_slug}`;
  if (current.some((item) => `${item.company}:${item.role_slug}` === key)) {
    return { ok: true, already_saved: true, total: current.length };
  }
  if (current.length >= MAX_SHORTLIST) {
    return { ok: false, reason: `The shortlist holds at most ${MAX_SHORTLIST} roles. Remove one on the Shortlist page first.` };
  }
  const item = { ...args, company_name: companyName(args.company), saved_at: new Date().toISOString() };
  writeStored(STORAGE_KEYS.shortlist, [...current, item]);
  return { ok: true, already_saved: false, total: current.length + 1 };
}

const ACTIONS = [
  {
    name: "get_profile_shareable",
    description: "Read the profile fields the candidate allows you to share with companies: skills, years of experience, location, remote preference, visa need and salary floor. It never returns a name, email, phone number or CV. Changes nothing. Call it at the start of each turn that asks companies anything.",
    effect: "read",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    execute: readShareableProfile,
  },
  {
    name: "get_companies",
    description: "Read the companies you can ask: id, name and careers page link. Changes nothing. Call it before giving any company link.",
    effect: "read",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    execute: () => ({ companies: SITE.partners.map((partner) => ({ id: partner.id, name: partner.name, careers_page: `${partner.origin}/`, roles_page: `${partner.origin}/roles` })) }),
  },
  {
    name: "render_comparison",
    description: "Show a comparison table of roles on this page, replacing the last one. Call it only after companies answered a role search, with one row per role and only values the companies gave. The candidate can clear the table on the page.",
    effect: "write",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["rows"],
      properties: {
        question: { type: "string", maxLength: 200, description: "What the candidate asked, in a few words." },
        rows: {
          type: "array",
          minItems: 1,
          maxItems: MAX_ROWS,
          description: "One row per role, best fit first.",
          items: {
            type: "object",
            additionalProperties: false,
            required: ["company", "role_title", "role_slug"],
            properties: {
              company: COMPANY_FIELD,
              role_title: TITLE_FIELD,
              role_slug: SLUG_FIELD,
              location: { type: "string", maxLength: 160, description: "Where the role is based." },
              remote: { type: "boolean", description: "True when the role is remote." },
              salary_range: { type: "string", maxLength: 60, description: "Salary range as the company gave it, such as $95,000 to $130,000." },
              visa_sponsorship: { type: "boolean", description: "True when the role sponsors visas." },
              fit_score: { type: "integer", minimum: 0, maximum: 100, description: "The company's fit score. Leave it out when the company gave none." },
              gaps: { type: "array", maxItems: 12, items: { type: "string", maxLength: 60 }, description: "Required skills the candidate lacks, as the company listed them." },
            },
          },
        },
      },
    },
    execute: showComparison,
  },
  {
    name: "save_shortlist",
    description: "Save one role to the candidate's shortlist in this browser. Call it only when the candidate asks to save or shortlist a role. They can remove it on the Shortlist page.",
    effect: "write",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["company", "role_slug", "role_title"],
      properties: {
        company: COMPANY_FIELD,
        role_slug: SLUG_FIELD,
        role_title: TITLE_FIELD,
        salary_range: { type: "string", maxLength: 60, description: "Salary range as the company gave it." },
        fit_score: { type: "integer", minimum: 0, maximum: 100, description: "The company's fit score, if it gave one." },
        note: { type: "string", maxLength: 200, description: "A short note the candidate asked to keep." },
      },
    },
    execute: saveToShortlist,
  },
];

/**
 * Register Scout's actions with the runtime.
 *
 * :param actions: The runtime registry facade with a register(definition) method.
 */
export function registerActions(actions) {
  for (const definition of ACTIONS) {
    actions.register(definition);
  }
}
