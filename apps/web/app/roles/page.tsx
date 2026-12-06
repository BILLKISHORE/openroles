import type { Metadata } from "next";

import { RoleFiltersForm } from "@/components/roles/RoleFiltersForm";
import { RoleList } from "@/components/roles/RoleList";
import { Band } from "@/components/site/Band";
import { PageHead } from "@/components/site/PageHead";
import { PageShell } from "@/components/site/PageShell";
import { fetchRoles } from "@/lib/careers/api";
import { requireSiteKind } from "@/lib/require-site";
import { parseRoleFilters } from "@/lib/careers/format";

interface RolesPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export const metadata: Metadata = { title: "Open roles" };

export default async function RolesPage({ searchParams }: RolesPageProps) {
  const site = await requireSiteKind("company");
  const filters = parseRoleFilters(await searchParams);
  const roles = await fetchRoles(site.id, filters);
  const isFiltered = Object.keys(filters).length > 0;

  return (
    <PageShell site={site}>
      <PageHead id="roles-heading" title="Open roles">
        Every role lists its pay range, where you can work and whether we sponsor a visa.
      </PageHead>
      <Band className="pt-10 sm:pt-12">
        <RoleFiltersForm filters={filters} />
        <p role="status" className="mt-10 mb-4 font-medium">
          {roles.length} {roles.length === 1 ? "role" : "roles"}
          {isFiltered ? " match your filters" : " open"}
        </p>
        {roles.length > 0 ? (
          <RoleList roles={roles} />
        ) : (
          <div className="bg-tint px-5 py-10">
            <h2 className="text-3xl">No roles match those filters</h2>
            <p className="mt-2 text-muted-foreground">Try a lower pay floor, another skill, or clear the filters to see every role.</p>
          </div>
        )}
      </Band>
    </PageShell>
  );
}
