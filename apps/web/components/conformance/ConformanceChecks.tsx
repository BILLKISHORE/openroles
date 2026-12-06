"use client";

import { useCallback, useState } from "react";

import { Button } from "@/components/ui/button";

export interface ConformanceConfig {
  fixtures: string;
  sites: { name: string; origin: string }[];
  peer: { name: string; origin: string };
  denied: { name: string; origin: string };
  manifest: { llm_router: { base_url: string; byok_router: string } };
}

interface CheckResult {
  pass: boolean;
  evidence: string[];
  detail: unknown;
}

interface ChecksModule {
  runCheck: (id: string, config: ConformanceConfig) => Promise<CheckResult>;
}

interface CheckInfo {
  id: string;
  title: string;
  note?: string;
}

type CheckState = { status: "idle" } | { status: "running" } | { status: "done"; result: CheckResult };

const CHECKS: readonly CheckInfo[] = [
  { id: "publication", title: "A two-agent network and a manifest, published on the web" },
  { id: "inference", title: "Runs on the site's default router, and on a visitor's own key" },
  { id: "internal-and-action", title: "Calls an internal agent and a registered site action" },
  { id: "peer-load", title: "After approval, loads an exact named network from a second origin and runs it here", note: "Your browser will ask you to allow the contact." },
  { id: "key-isolation", title: "The second site never receives the visitor's key and cannot change the router" },
  { id: "private-context", title: "Private context is absent at the peer unless a field is named" },
  { id: "visible-errors", title: "Stops an invalid network, a cycle, an over-budget request and a denied origin" },
];

const CHECKS_SCRIPT = "/conformance/checks.js";

async function loadChecks(): Promise<ChecksModule> {
  const url = new URL(CHECKS_SCRIPT, window.location.origin).href;
  return (await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ url)) as ChecksModule;
}

function StatusLabel({ state }: { state: CheckState }) {
  if (state.status === "running") {
    return <span className="text-muted-foreground">Running…</span>;
  }
  if (state.status === "idle") {
    return <span className="text-muted-foreground">Not run yet</span>;
  }
  return state.result.pass ? (
    <span className="rounded-sm bg-foreground px-2.5 py-1 font-medium text-background">Passed</span>
  ) : (
    <span className="rounded-sm bg-destructive px-2.5 py-1 font-medium text-background">Failed</span>
  );
}

export function ConformanceChecks({ config }: { config: ConformanceConfig }) {
  const [states, setStates] = useState<Record<string, CheckState>>({});
  const [isRunningAll, setIsRunningAll] = useState(false);

  const run = useCallback(
    async (id: string) => {
      setStates((current) => ({ ...current, [id]: { status: "running" } }));
      let result: CheckResult;
      try {
        result = await (await loadChecks()).runCheck(id, config);
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : "unknown error";
        result = { pass: false, evidence: [`The checks could not load: ${message}`], detail: null };
      }
      setStates((current) => ({ ...current, [id]: { status: "done", result } }));
    },
    [config],
  );

  async function runAll() {
    setIsRunningAll(true);
    // One at a time: each check watches this page's own requests while it runs.
    for (const check of CHECKS) {
      await run(check.id);
    }
    setIsRunningAll(false);
  }

  const done = CHECKS.filter((check) => states[check.id]?.status === "done");
  const passed = done.filter((check) => {
    const state = states[check.id];
    return state?.status === "done" && state.result.pass;
  });

  return (
    <div className="mt-8 lg:col-start-1 lg:row-start-1 lg:mt-0 lg:contents">
      <div className="flex flex-wrap items-center gap-5 lg:col-start-1 lg:row-start-2 lg:self-start">
        <Button size="lg" onClick={() => void runAll()} disabled={isRunningAll}>Run all seven checks</Button>
        <p role="status" data-testid="conformance-summary" className="text-lg font-medium">
          {done.length === 0 ? "No check has run yet." : `${passed.length} of ${done.length} run checks passed.`}
        </p>
      </div>
      <ol className="zebra mt-10 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-0">
        {CHECKS.map((check, index) => {
          const state = states[check.id] ?? { status: "idle" };
          return (
            <li key={check.id} data-testid={`check-${check.id}`} data-status={state.status === "done" ? (state.result.pass ? "passed" : "failed") : state.status} className="px-4 py-6 sm:px-5">
              <div className="grid gap-3 sm:grid-cols-[2.5rem_minmax(0,1fr)_auto] sm:items-start">
                <span aria-hidden="true" className="font-heading text-4xl leading-none text-site-accent">{index + 1}</span>
                <div>
                  <h2 className="font-sans text-lg font-semibold tracking-normal">{check.title}</h2>
                  {check.note ? <p className="mt-1 text-sm text-muted-foreground">{check.note}</p> : null}
                </div>
                <div className="flex items-center gap-3 text-sm">
                  <StatusLabel state={state} />
                  <Button variant="link" onClick={() => void run(check.id)} disabled={state.status === "running" || isRunningAll} aria-label={`Run check ${index + 1}`}>
                    Run
                  </Button>
                </div>
              </div>
              {state.status === "done" ? (
                <div className="mt-4 sm:ml-10">
                  <ul className="grid list-disc gap-1.5 pl-5 text-sm">
                    {state.result.evidence.map((line) => (
                      <li key={line} className="break-words">{line}</li>
                    ))}
                  </ul>
                  {state.result.detail ? (
                    <details className="mt-3 text-sm">
                      <summary className="cursor-pointer font-medium">Trace: what the runtime did</summary>
                      <pre className="mt-2 max-h-80 overflow-auto bg-ink p-4 text-xs whitespace-pre-wrap break-words text-paper">
                        {JSON.stringify(state.result.detail, null, 2)}
                      </pre>
                    </details>
                  ) : null}
                </div>
              ) : null}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
