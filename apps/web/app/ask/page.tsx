import type { Metadata } from "next";

import { AssistantSection } from "@/components/assistant/AssistantSection";
import { ComparisonTable } from "@/components/scout/ComparisonTable";
import { PageShell } from "@/components/site/PageShell";
import { requireSiteKind } from "@/lib/require-site";

export const metadata: Metadata = { title: "Ask Scout" };

export default async function AskPage() {
  const site = await requireSiteKind("scout");

  return (
    <PageShell site={site}>
      <div className="py-12 sm:py-16">
        <h1 className="sr-only">Ask Scout</h1>
        <AssistantSection
          heading="Ask every company at once"
          intro="Scout asks each company's own careers agent and compares the answers. Before it contacts a company, a card names that company and shows the request. Allow or decline each one."
        />
        <ComparisonTable />
      </div>
    </PageShell>
  );
}
