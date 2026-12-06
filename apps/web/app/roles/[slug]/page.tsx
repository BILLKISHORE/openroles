import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Band } from "@/components/site/Band";
import { FactStrip } from "@/components/site/FactStrip";
import { PageShell } from "@/components/site/PageShell";
import { Button } from "@/components/ui/button";
import { fetchRole } from "@/lib/careers/api";
import { currentSite } from "@/lib/current-site";
import { requireSiteKind } from "@/lib/require-site";
import { formatPostedDate, formatSalaryRange, seniorityLabel } from "@/lib/careers/format";

interface RolePageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: RolePageProps): Promise<Metadata> {
  const site = await currentSite();
  const role = site.kind === "company" ? await fetchRole(site.id, (await params).slug) : null;
  return { title: role ? `${role.title} at ${site.shortName}` : "Role not found" };
}

function SkillList({ title, skills }: { title: string; skills: readonly string[] }) {
  if (skills.length === 0) {
    return null;
  }
  return (
    <section>
      <h2 className="font-sans text-xl font-semibold tracking-normal">{title}</h2>
      <ul className="mt-3 grid gap-x-8 gap-y-1.5 text-lg sm:grid-cols-2">
        {skills.map((skill) => (
          <li key={skill} className="flex items-baseline gap-3">
            <span aria-hidden="true" className="size-2 shrink-0 -translate-y-0.5 bg-site-accent" />
            {skill}
          </li>
        ))}
      </ul>
    </section>
  );
}

export default async function RolePage({ params }: RolePageProps) {
  const site = await requireSiteKind("company");
  const role = await fetchRole(site.id, (await params).slug);
  if (!role) {
    notFound();
  }
  const facts = [
    { label: "Pay range, a year", value: formatSalaryRange(role) },
    { label: "Location", value: role.remote && !/remote/i.test(role.location) ? `${role.location} (remote)` : role.location },
    { label: "Visa sponsorship", value: role.visa_sponsorship ? "Offered for this role" : "Not offered for this role" },
    { label: "Level", value: seniorityLabel(role.seniority) },
    { label: "Posted", value: formatPostedDate(role.posted_at) },
  ];

  return (
    <PageShell site={site}>
      <article>
        <div className="band-field">
          <header className="wrap pt-8 pb-12 sm:pt-10 sm:pb-16">
            <Link href="/roles" className="text-sm font-medium underline decoration-2 underline-offset-4">
              All open roles
            </Link>
            <p className="mt-8 text-lg font-medium">{role.team}</p>
            <h1 className="mt-2 mb-12 max-w-4xl text-5xl leading-none text-balance sm:text-7xl">{role.title}</h1>
            <FactStrip facts={facts} label="Role facts" />
          </header>
        </div>
        <Band className="grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)]">
          <div className="grid gap-10">
            <p className="max-w-2xl text-xl leading-relaxed">{role.description}</p>
            <SkillList title="What you need" skills={role.skills} />
            <SkillList title="Nice to have" skills={role.nice_to_have} />
          </div>
          <aside aria-label="Next step" className="self-start bg-tint p-6 lg:sticky lg:top-6">
            <Button asChild size="lg" className="h-auto min-h-12 w-full py-2 text-center whitespace-normal">
              <Link href="/#assistant">Ask our agent about this role</Link>
            </Button>
            <p className="mt-4 text-sm text-muted-foreground">
              The agent can check how well you fit and start your application. The role slug is{" "}
              <code className="font-sans font-medium text-foreground">{role.slug}</code>.
            </p>
          </aside>
        </Band>
      </article>
    </PageShell>
  );
}
