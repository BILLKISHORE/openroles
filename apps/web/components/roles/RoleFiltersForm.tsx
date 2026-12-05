import Link from "next/link";

import { Button } from "@/components/ui/button";
import type { RoleFilters } from "@/lib/careers/types";

interface RoleFiltersFormProps {
  filters: RoleFilters;
}

const FIELD = "h-11 w-full rounded-md border border-input bg-background px-3 text-base";

/** A plain GET form: the filters live in the URL, so a filtered list can be shared. */
export function RoleFiltersForm({ filters }: RoleFiltersFormProps) {
  return (
    <form method="get" action="/roles" role="search" aria-label="Filter roles" className="grid gap-4 sm:grid-cols-[2fr_1fr_auto_auto_auto] sm:items-end">
      <label className="grid gap-1 text-sm font-medium">
        Skill, title or place
        <input type="search" name="query" defaultValue={filters.query ?? ""} maxLength={80} placeholder="React" className={FIELD} />
      </label>
      <label className="grid gap-1 text-sm font-medium">
        Pays at least (per year)
        <input type="number" name="min_salary" defaultValue={filters.minSalary ?? ""} min={0} max={1000000} step={5000} inputMode="numeric" placeholder="80000" className={FIELD} />
      </label>
      <label className="flex h-11 items-center gap-2 text-sm font-medium">
        <input type="checkbox" name="remote" value="true" defaultChecked={filters.remote === true} className="size-4 accent-[var(--site-accent)]" />
        Remote
      </label>
      <label className="flex h-11 items-center gap-2 text-sm font-medium">
        <input type="checkbox" name="visa" value="true" defaultChecked={filters.visa === true} className="size-4 accent-[var(--site-accent)]" />
        Sponsors visas
      </label>
      <span className="flex gap-2">
        <Button type="submit" size="lg">Filter</Button>
        <Button asChild variant="outline" size="lg">
          <Link href="/roles">Clear</Link>
        </Button>
      </span>
    </form>
  );
}
