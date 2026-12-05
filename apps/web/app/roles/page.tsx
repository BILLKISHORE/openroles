import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { RoleFiltersForm } from "@/components/roles/RoleFiltersForm";
import { RoleList } from "@/components/roles/RoleList";
import { PageShell } from "@/components/site/PageShell";
import { fetchRoles } from "@/lib/careers/api";
import { parseRoleFilters } from "@/lib/careers/format";
import { currentSite } from "@/lib/current-site";

interface RolesPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export const metadata: Metadata = { title: "Open roles" };

export default async function RolesPage({ searchParams }: RolesPageProps) {
  const site = await currentSite();
  if (site.kind !== "company") {
    notFound();
  }
  const filters = parseRoleFilters(await searchParams);
  const roles = await fetchRoles(site.id, filters);
  const isFiltered = Object.keys(filters).length > 0;

  return (
    <PageShell site={site}>
      <section aria-labelledby="roles-heading" className="py-12 sm:py-16">
        <h1 id="roles-heading" className="text-5xl font-semibold tracking-tight sm:text-6xl">Open roles</h1>
        <p className="mt-3 text-lg text-muted-foreground">Every role lists its pay range, where you can work and whether we sponsor a visa.</p>
        <div className="mt-8">
          <RoleFiltersForm filters={filters} />
        </div>
        <p role="status" className="mt-8 mb-3 text-sm text-muted-foreground">
          {roles.length} {roles.length === 1 ? "role" : "roles"}
          {isFiltered ? " match your filters" : " open"}
        </p>
        {roles.length > 0 ? (
          <RoleList roles={roles} />
        ) : (
          <div className="border-t-2 border-foreground py-10">
            <h2 className="text-2xl font-semibold tracking-tight">No roles match those filters</h2>
            <p className="mt-2 text-muted-foreground">Try a lower pay floor, another skill, or clear the filters to see every role.</p>
          </div>
        )}
      </section>
    </PageShell>
  );
}
