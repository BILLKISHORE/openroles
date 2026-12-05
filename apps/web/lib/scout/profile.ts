/**
 * The candidate's profile, split into what may be shared with companies and what never is.
 *
 * The two halves are stored under separate localStorage keys. The agents' actions module
 * (agents/scout/agent/site-actions.js) reads only the shareable key.
 */

export const REMOTE_PREFERENCES = ["any", "remote", "hybrid", "onsite"] as const;

export type RemotePreference = (typeof REMOTE_PREFERENCES)[number];

export interface ShareableProfile {
  skills: string[];
  years: number | null;
  location: string;
  remote_preference: RemotePreference;
  needs_visa: boolean;
  salary_floor: number | null;
}

export interface PrivateProfile {
  name: string;
  email: string;
  phone: string;
}

export const EMPTY_SHAREABLE: ShareableProfile = {
  skills: [],
  years: null,
  location: "",
  remote_preference: "any",
  needs_visa: false,
  salary_floor: null,
};

export const EMPTY_PRIVATE: PrivateProfile = { name: "", email: "", phone: "" };

export const SHAREABLE_FIELD_NAMES = Object.keys(EMPTY_SHAREABLE) as (keyof ShareableProfile)[];
export const PRIVATE_FIELD_NAMES = Object.keys(EMPTY_PRIVATE) as (keyof PrivateProfile)[];

const MAX_SKILLS = 50;
const MAX_SKILL_LENGTH = 60;
const MAX_YEARS = 60;
const MAX_SALARY = 1_000_000;
const MAX_TEXT = 120;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Split typed skills on commas and new lines, trim them and drop repeats, keeping order. */
export function parseSkills(text: string): string[] {
  const seen = new Set<string>();
  const skills: string[] = [];
  for (const piece of text.split(/[,\n]/)) {
    const skill = piece.trim().replace(/\s+/g, " ").slice(0, MAX_SKILL_LENGTH);
    const key = skill.toLowerCase();
    if (skill && !seen.has(key)) {
      seen.add(key);
      skills.push(skill);
    }
  }
  return skills.slice(0, MAX_SKILLS);
}

function boundedNumber(value: unknown, max: number): number | null {
  const number = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  return typeof number === "number" && Number.isFinite(number) && number >= 0 && number <= max ? number : null;
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim().slice(0, MAX_TEXT) : "";
}

/** Clean untrusted input (a form, a parsed CV or stored JSON) into a shareable profile. */
export function sanitizeShareable(input: unknown): ShareableProfile {
  const source = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const skills = Array.isArray(source.skills) ? parseSkills(source.skills.filter((s) => typeof s === "string").join(",")) : [];
  const preference = REMOTE_PREFERENCES.find((option) => option === source.remote_preference) ?? "any";
  const salary = boundedNumber(source.salary_floor, MAX_SALARY);
  return {
    skills,
    years: boundedNumber(source.years, MAX_YEARS),
    location: text(source.location),
    remote_preference: preference,
    needs_visa: source.needs_visa === true,
    salary_floor: salary === null ? null : Math.round(salary),
  };
}

export function sanitizePrivate(input: unknown): PrivateProfile {
  const source = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  return { name: text(source.name), email: text(source.email), phone: text(source.phone) };
}

export interface ProfileProblems {
  skills?: string;
  email?: string;
}

/** Problems that stop a save. Private fields are optional, but an email must look like one. */
export function profileProblems(shareable: ShareableProfile, personal: PrivateProfile): ProfileProblems {
  const problems: ProfileProblems = {};
  if (shareable.skills.length === 0) {
    problems.skills = "Add at least one skill, so companies can check your fit.";
  }
  if (personal.email && !EMAIL.test(personal.email)) {
    problems.email = "Enter an email address, such as name@example.com, or leave it empty.";
  }
  return problems;
}
