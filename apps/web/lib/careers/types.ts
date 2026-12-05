export interface Company {
  slug: string;
  name: string;
  tagline: string;
  origin: string;
  visa_sponsor: boolean;
  remote_policy: string;
  open_role_count: number;
}

export interface RoleSummary {
  slug: string;
  title: string;
  team: string;
  location: string;
  remote: boolean;
  salary_min: number;
  salary_max: number;
  currency: string;
  visa_sponsorship: boolean;
  seniority: string;
  skills: string[];
  posted_at: string;
}

export interface RoleDetail extends RoleSummary {
  nice_to_have: string[];
  description: string;
}

export interface RoleFilters {
  query?: string;
  remote?: boolean;
  visa?: boolean;
  minSalary?: number;
}

export interface ApiEnvelope<T> {
  success: boolean;
  data: T | null;
  error: string | null;
  meta?: { total: number };
}
