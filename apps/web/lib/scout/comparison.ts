/** What the agents' render_comparison and save_shortlist actions store, cleaned for display. */

export interface ComparisonRow {
  company: string;
  company_name: string;
  role_title: string;
  role_slug: string;
  location?: string;
  remote?: boolean;
  salary_range?: string;
  visa_sponsorship?: boolean;
  fit_score?: number;
  gaps?: string[];
}

export interface Comparison {
  question: string;
  rows: ComparisonRow[];
  shown_at: string;
}

export interface ShortlistItem {
  company: string;
  company_name: string;
  role_slug: string;
  role_title: string;
  salary_range?: string;
  fit_score?: number;
  note?: string;
  saved_at: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasRoleIdentity(value: unknown): value is Record<string, unknown> {
  return isRecord(value) && typeof value.company === "string" && typeof value.role_slug === "string" && typeof value.role_title === "string";
}

/** Stored data may have been edited by hand or by an older version. Keep only usable rows. */
export function parseComparison(stored: unknown): Comparison | null {
  if (!isRecord(stored) || !Array.isArray(stored.rows)) {
    return null;
  }
  const rows = stored.rows.filter(hasRoleIdentity) as unknown as ComparisonRow[];
  if (rows.length === 0) {
    return null;
  }
  return {
    question: typeof stored.question === "string" ? stored.question : "",
    rows,
    shown_at: typeof stored.shown_at === "string" ? stored.shown_at : "",
  };
}

export function parseShortlist(stored: unknown): ShortlistItem[] {
  return Array.isArray(stored) ? (stored.filter(hasRoleIdentity) as unknown as ShortlistItem[]) : [];
}

export function yesNo(value: boolean | undefined): string {
  if (value === undefined) {
    return "Not stated";
  }
  return value ? "Yes" : "No";
}

/** Fit bands, so the score is not conveyed by colour alone. */
export function fitBand(score: number | undefined): string {
  if (score === undefined) {
    return "No score";
  }
  if (score >= 75) {
    return "Strong fit";
  }
  return score >= 50 ? "Partial fit" : "Weak fit";
}
