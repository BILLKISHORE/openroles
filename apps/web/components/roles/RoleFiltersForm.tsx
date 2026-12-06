import Link from "next/link";

import { Button } from "@/components/ui/button";
import type { RoleFilters } from "@/lib/careers/types";

interface RoleFiltersFormProps {
  filters: RoleFilters;
}

// The same printed-form field as components/ui/input: a tinted box on an ink line.
const FIELD = "h-12 w-full rounded-none border-0 border-b-2 border-foreground bg-muted px-3 text-base placeholder:text-muted-foreground focus-visible:bg-background";

/** A plain GET form: the filters live in the URL, so a filtered list can be shared. */
export function RoleFiltersForm({ filters }: RoleFiltersFormProps) {
  return (
    <form method="get" action="/roles" role="search" aria-label="Filter roles" className="grid gap-x-6 gap-y-4 sm:grid-cols-[2fr_1fr_auto_auto_auto] sm:items-end">
      <label className="grid gap-1.5 text-sm font-medium">
        Skill, title or place
        <input type="search" name="query" defaultValue={filters.query ?? ""} maxLength={80} placeholder="React" className={FIELD} />
      </label>
      <label className="grid gap-1.5 text-sm font-medium">
        Pays at least (per year)
        <input type="number" name="min_salary" defaultValue={filters.minSalary ?? ""} min={0} max={1000000} step={5000} inputMode="numeric" placeholder="80000" className={FIELD} />
      </label>
      <label className="flex h-12 items-center gap-2 text-sm font-medium">
        <input type="checkbox" name="remote" value="true" defaultChecked={filters.remote === true} className="size-5 accent-[var(--foreground)]" />
        Remote
      </label>
      <label className="flex h-12 items-center gap-2 text-sm font-medium">
        <input type="checkbox" name="visa" value="true" defaultChecked={filters.visa === true} className="size-5 accent-[var(--foreground)]" />
        Sponsors visas
      </label>
      <span className="flex items-center gap-5">
        <Button type="submit" size="lg">Filter</Button>
        <Link href="/roles" className="font-medium underline decoration-2 underline-offset-4">Clear</Link>
      </span>
    </form>
  );
}
