import type { Metadata } from "next";

import { ShortlistView } from "@/components/scout/ShortlistView";
import { Band } from "@/components/site/Band";
import { PageHead } from "@/components/site/PageHead";
import { PageShell } from "@/components/site/PageShell";
import { requireSiteKind } from "@/lib/require-site";

export const metadata: Metadata = { title: "Shortlist" };

export default async function ShortlistPage() {
  const site = await requireSiteKind("scout");

  return (
    <PageShell site={site}>
      <PageHead id="shortlist-heading" title="Shortlist">
        Roles you asked Scout to keep. Stored in this browser only.
      </PageHead>
      <Band>
        <section aria-labelledby="shortlist-heading">
          <ShortlistView />
        </section>
      </Band>
    </PageShell>
  );
}
