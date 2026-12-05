import Link from "next/link";
import { notFound } from "next/navigation";

import { AssistantSection } from "@/components/assistant/AssistantSection";
import { RoleList } from "@/components/roles/RoleList";
import { Button } from "@/components/ui/button";
import { fetchCompany, fetchRoles } from "@/lib/careers/api";
import type { SiteConfig } from "@/lib/site";

interface CompanyHomeProps {
  site: SiteConfig;
}

const FEATURED_ROLES = 4;

export async function CompanyHome({ site }: CompanyHomeProps) {
  const [company, roles] = await Promise.all([fetchCompany(site.id), fetchRoles(site.id)]);
  if (!company) {
    notFound();
  }
  const facts = [
    { label: "Open roles", value: String(company.open_role_count) },
    { label: "Remote roles", value: String(roles.filter((role) => role.remote).length) },
    { label: "Visa sponsorship", value: company.visa_sponsor ? "On some roles" : "Not offered" },
  ];

  return (
    <>
      <section aria-labelledby="hero-heading" className="grid gap-10 py-14 sm:py-20 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)] lg:items-end">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.14em] text-site-accent">Careers at {company.name}</p>
          <h1 id="hero-heading" className="mt-4 text-5xl font-semibold leading-[1.02] tracking-tight text-balance sm:text-7xl">
            {company.tagline}
          </h1>
          <p className="mt-6 max-w-xl text-lg text-muted-foreground">{company.remote_policy}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href="/roles">See all {company.open_role_count} roles</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/#assistant">Ask our careers agent</Link>
            </Button>
          </div>
        </div>
        <dl className="grid grid-cols-3 border-t-2 border-foreground lg:grid-cols-1">
          {facts.map((fact) => (
            <div key={fact.label} className="border-b border-border py-4 lg:flex lg:items-baseline lg:justify-between">
              <dt className="text-sm text-muted-foreground">{fact.label}</dt>
              <dd className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">{fact.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="roles-heading" className="pb-16">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <h2 id="roles-heading" className="text-3xl font-semibold tracking-tight sm:text-4xl">Newest roles</h2>
          <Link href="/roles" className="text-sm font-medium underline decoration-site-accent decoration-2 underline-offset-4">
            All roles and filters
          </Link>
        </div>
        <RoleList roles={roles.slice(0, FEATURED_ROLES)} />
      </section>

      <AssistantSection
        heading={`Ask the ${site.shortName} careers agent`}
        intro="Ask about pay ranges, remote work, visa sponsorship or how well a role fits your skills. It reads the same role data as this page and can start an application for you."
      />
    </>
  );
}
