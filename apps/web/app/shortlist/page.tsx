import type { Metadata } from "next";

import { ShortlistView } from "@/components/scout/ShortlistView";
import { PageShell } from "@/components/site/PageShell";
import { requireSiteKind } from "@/lib/require-site";

export const metadata: Metadata = { title: "Shortlist" };

export default async function ShortlistPage() {
  const site = await requireSiteKind("scout");

  return (
    <PageShell site={site}>
      <section aria-labelledby="shortlist-heading" className="py-12 sm:py-16">
        <h1 id="shortlist-heading" className="text-5xl font-semibold tracking-tight sm:text-6xl">Shortlist</h1>
        <p className="mt-3 mb-10 text-lg text-muted-foreground">Roles you asked Scout to keep. Stored in this browser only.</p>
        <ShortlistView />
      </section>
    </PageShell>
  );
}
