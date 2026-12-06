import Link from "next/link";
import { notFound } from "next/navigation";

import { AssistantSection } from "@/components/assistant/AssistantSection";
import { RoleList } from "@/components/roles/RoleList";
import { Band } from "@/components/site/Band";
import { FactStrip } from "@/components/site/FactStrip";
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
      <Band tone="field" className="pt-8 sm:pt-12">
        <section aria-labelledby="hero-heading">
          <h1 id="hero-heading" className="max-w-5xl text-5xl leading-[0.98] text-balance sm:text-7xl xl:text-[5.25rem]">
            {company.tagline}
          </h1>
          <p className="mt-7 max-w-xl text-lg">{company.remote_policy}</p>
          <p className="mt-9 mb-14 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Button asChild size="lg">
              <Link href="/roles">See all {company.open_role_count} roles</Link>
            </Button>
            <Link href="/#assistant" className="font-medium underline decoration-2 underline-offset-4">or ask our careers agent</Link>
          </p>
          <FactStrip facts={facts} label="This company at a glance" />
        </section>
      </Band>

      <Band>
        <section aria-labelledby="roles-heading">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
            <h2 id="roles-heading" className="text-4xl leading-none sm:text-5xl">Newest roles</h2>
            <Link href="/roles" className="font-medium underline decoration-site-accent decoration-2 underline-offset-4">
              All roles and filters
            </Link>
          </div>
          <RoleList roles={roles.slice(0, FEATURED_ROLES)} />
        </section>
      </Band>

      <Band tone="tint">
        <AssistantSection
          heading={`Ask the ${site.shortName} careers agent`}
          intro="Ask about pay ranges, remote work, visa sponsorship or how well a role fits your skills. It reads the same role data as this page and can start an application for you."
        />
      </Band>
    </>
  );
}
