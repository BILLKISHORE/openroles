import type { RoleFilters, RoleSummary } from "./types";

const MAX_QUERY_LENGTH = 80;
const MAX_SALARY = 1_000_000;

type SearchParams = Readonly<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** Read role filters from the URL. Anything unreadable is dropped, never passed on. */
export function parseRoleFilters(params: SearchParams): RoleFilters {
  const filters: RoleFilters = {};
  const query = first(params.query)?.trim().slice(0, MAX_QUERY_LENGTH);
  if (query) {
    filters.query = query;
  }
  if (first(params.remote) === "true") {
    filters.remote = true;
  }
  if (first(params.visa) === "true") {
    filters.visa = true;
  }
  const minSalary = Number(first(params.min_salary));
  if (Number.isInteger(minSalary) && minSalary > 0 && minSalary <= MAX_SALARY) {
    filters.minSalary = minSalary;
  }
  return filters;
}

export function roleFiltersToQuery(filters: RoleFilters): string {
  const params = new URLSearchParams();
  if (filters.query) params.set("query", filters.query);
  if (filters.remote !== undefined) params.set("remote", String(filters.remote));
  if (filters.visa !== undefined) params.set("visa", String(filters.visa));
  if (filters.minSalary !== undefined) params.set("min_salary", String(filters.minSalary));
  const text = params.toString();
  return text ? `?${text}` : "";
}

function compactMoney(amount: number, currency: string): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    notation: "compact",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatSalaryRange(role: Pick<RoleSummary, "salary_min" | "salary_max" | "currency">): string {
  return `${compactMoney(role.salary_min, role.currency)} to ${compactMoney(role.salary_max, role.currency)}`;
}

export function formatPostedDate(isoDate: string): string {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${isoDate}T00:00:00Z`),
  );
}

export function seniorityLabel(seniority: string): string {
  return seniority.charAt(0).toUpperCase() + seniority.slice(1);
}
