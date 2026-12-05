import { readFile } from "node:fs/promises";
import path from "node:path";

import type { Metadata } from "next";

import { ConformanceChecks, type ConformanceConfig } from "@/components/conformance/ConformanceChecks";
import { PageShell } from "@/components/site/PageShell";
import { FIXTURE_NAMES } from "@/lib/conformance-fixtures";
import { requireSiteKind } from "@/lib/require-site";
import { SITE_IDS, getSite, resolveOrigins } from "@/lib/site";

export const metadata: Metadata = { title: "Conformance" };

async function scoutRouter(): Promise<ConformanceConfig["manifest"]> {
  const file = path.join(process.cwd(), "agent-sites", "scout", "agent-manifest.json");
  const manifest = JSON.parse(await readFile(file, "utf8")) as ConformanceConfig["manifest"];
  return { llm_router: manifest.llm_router };
}

export default async function ConformancePage() {
  const site = await requireSiteKind("scout");
  const origins = resolveOrigins(process.env);
  const config: ConformanceConfig = {
    fixtures: `${origins.scout}/conformance/fixtures`,
    sites: SITE_IDS.map((id) => ({ name: getSite(id).shortName, origin: origins[id] })),
    peer: { name: getSite("kestrel").shortName, origin: origins.kestrel },
    denied: { name: getSite("northwind").shortName, origin: origins.northwind },
    manifest: await scoutRouter(),
  };

  return (
    <PageShell site={site}>
      <section aria-labelledby="conformance-heading" className="max-w-4xl py-12 sm:py-16">
        <h1 id="conformance-heading" className="text-5xl sm:text-6xl">Conformance</h1>
        <p className="mt-4 text-lg text-muted-foreground">
          Seven live checks, one for each interoperability check in section 6 of the Open Agentic Web MVP
          profile. They run in your browser, on this page.
        </p>
        <div className="mt-6 rounded-lg border border-border bg-surface p-5 text-sm">
          <p className="font-medium">What is real and what is scripted</p>
          <p className="mt-1 text-muted-foreground">
            The checks use the unchanged browser runtime, the files these sites publish, and real requests
            to a second origin. Only the model is replaced: while a check runs, this page answers the model
            calls itself with fixed replies, so a check costs nothing and gives the same result every time.
            Open a check&apos;s trace to see what the runtime did.
          </p>
          <p className="mt-3 text-muted-foreground">
            Fixture networks:{" "}
            {FIXTURE_NAMES.map((name, index) => (
              <span key={name}>
                {index > 0 ? ", " : ""}
                <a className="underline underline-offset-4" href={`/conformance/fixtures/${name}/agent-manifest.json`}>{name}</a>
              </span>
            ))}
            . Three of them are broken on purpose.
          </p>
        </div>
        <div className="mt-10">
          <ConformanceChecks config={config} />
        </div>
      </section>
    </PageShell>
  );
}
