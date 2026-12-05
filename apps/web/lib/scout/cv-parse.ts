/**
 * Simple heuristics that pre-fill the profile from CV text. The text is extracted from a
 * PDF in the browser, and nothing here sends it anywhere. The candidate reviews every
 * field before saving, because heuristics get things wrong.
 */

import { type PrivateProfile, type ShareableProfile, parseSkills } from "./profile";

/** Skills looked for in the CV, in the spelling the companies' roles use. */
export const KNOWN_SKILLS = [
  "React", "React Native", "TypeScript", "JavaScript", "Node.js", "Next.js", "HTML", "CSS", "GraphQL",
  "Python", "FastAPI", "Django", "Go", "Rust", "Java", "Kotlin", "Swift", "SQL", "PostgreSQL",
  "Kubernetes", "Docker", "Terraform", "AWS", "Linux", "CI/CD", "Kafka", "Spark", "Airflow", "dbt",
  "PyTorch", "NLP", "Machine learning", "Statistics", "Testing", "Playwright", "Accessibility",
  "Figma", "User research", "Product management", "People management", "Distributed systems",
  "REST APIs", "Observability", "Technical writing", "Git",
] as const;

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
const PHONE = /(?:\+?\d[\d\s().-]{7,16}\d)/;
const YEARS = /(\d{1,2})\s*\+?\s*(?:years?|yrs?)(?:\s+of)?(?:\s+\w+){0,3}?\s+experience/i;
const YEARS_LOOSE = /(\d{1,2})\s*\+?\s*(?:years?|yrs?)/i;
const LOCATION = /(?:location|based in|address)\s*[:\-]?\s*([A-Za-z][A-Za-z .'-]{1,40}(?:,\s*[A-Za-z][A-Za-z .'-]{1,40})?)/i;
const MAX_NAME_WORDS = 4;

export interface CvGuess {
  shareable: Partial<ShareableProfile>;
  personal: Partial<PrivateProfile>;
}

function escapeForPattern(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function findSkills(text: string): string[] {
  const found = KNOWN_SKILLS.filter((skill) => {
    // Word edges that also work for names such as "Node.js" and "CI/CD".
    const pattern = new RegExp(`(^|[^A-Za-z0-9+#])${escapeForPattern(skill)}($|[^A-Za-z0-9+#])`, "i");
    return pattern.test(text);
  });
  return parseSkills(found.join(","));
}

function findName(lines: readonly string[]): string {
  for (const line of lines.slice(0, 5)) {
    const words = line.split(/\s+/);
    const looksLikeName = words.length >= 2 && words.length <= MAX_NAME_WORDS && words.every((word) => /^[A-Z][A-Za-z.'-]*$/.test(word));
    if (looksLikeName && !/curriculum|resume|vitae/i.test(line)) {
      return line;
    }
  }
  return "";
}

/** Guess profile fields from CV text. Fields that cannot be found are left out. */
export function guessProfileFromCv(text: string): CvGuess {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const shareable: Partial<ShareableProfile> = {};
  const personal: Partial<PrivateProfile> = {};

  const skills = findSkills(text);
  if (skills.length) shareable.skills = skills;
  const years = (YEARS.exec(text) ?? YEARS_LOOSE.exec(text))?.[1];
  if (years) shareable.years = Number(years);
  const location = LOCATION.exec(text)?.[1]?.trim();
  if (location) shareable.location = location;

  const email = EMAIL.exec(text)?.[0];
  if (email) personal.email = email;
  const phone = PHONE.exec(text.replace(email ?? "", ""))?.[0]?.trim();
  if (phone) personal.phone = phone;
  const name = findName(lines);
  if (name) personal.name = name;

  return { shareable, personal };
}
