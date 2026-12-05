import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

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
      <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
      <ul className="mt-3 flex flex-wrap gap-2">
        {skills.map((skill) => (
          <li key={skill} className="rounded-md border border-border bg-muted px-3 py-1 text-sm">{skill}</li>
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
    { label: "Pay range", value: `${formatSalaryRange(role)} a year` },
    { label: "Location", value: role.remote ? `${role.location} (remote)` : role.location },
    { label: "Visa sponsorship", value: role.visa_sponsorship ? "Offered for this role" : "Not offered for this role" },
    { label: "Level", value: seniorityLabel(role.seniority) },
    { label: "Posted", value: formatPostedDate(role.posted_at) },
  ];

  return (
    <PageShell site={site}>
      <article className="grid gap-12 py-12 sm:py-16 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)]">
        <div className="grid gap-8">
          <header>
            <Link href="/roles" className="text-sm font-medium underline decoration-site-accent decoration-2 underline-offset-4">
              All open roles
            </Link>
            <p className="mt-6 text-sm font-semibold uppercase tracking-[0.14em] text-site-accent">{role.team}</p>
            <h1 className="mt-2 text-4xl font-semibold tracking-tight text-balance sm:text-6xl">{role.title}</h1>
          </header>
          <p className="max-w-2xl text-lg leading-relaxed">{role.description}</p>
          <SkillList title="What you need" skills={role.skills} />
          <SkillList title="Nice to have" skills={role.nice_to_have} />
        </div>
        <aside aria-label="Role facts" className="self-start lg:sticky lg:top-6">
          <dl className="border-t-2 border-foreground">
            {facts.map((fact) => (
              <div key={fact.label} className="flex items-baseline justify-between gap-4 border-b border-border py-3">
                <dt className="text-sm text-muted-foreground">{fact.label}</dt>
                <dd className="text-right font-medium">{fact.value}</dd>
              </div>
            ))}
          </dl>
          <Button asChild size="lg" className="mt-6 w-full">
            <Link href="/#assistant">Ask our agent about this role</Link>
          </Button>
          <p className="mt-3 text-sm text-muted-foreground">
            The agent can check how well you fit and start your application. The role slug is{" "}
            <code className="font-mono">{role.slug}</code>.
          </p>
        </aside>
      </article>
    </PageShell>
  );
}
