"use client";

import { Button } from "@/components/ui/button";
import { fitBand, parseComparison, yesNo } from "@/lib/scout/comparison";
import { STORAGE_KEYS, removeStoredValue, useStoredValue } from "@/lib/scout/storage";

const COLUMNS = ["Company", "Role", "Salary range", "Remote", "Visa sponsorship", "Fit", "Gaps"] as const;

function FitCell({ score }: { score: number | undefined }) {
  if (score === undefined) {
    return <span className="text-muted-foreground">No score</span>;
  }
  return (
    <span className="flex items-center gap-3">
      <span className="font-heading text-3xl leading-none tabular-nums">{score}</span>
      <span className="grid gap-1">
        <span aria-hidden="true" className="block h-1.5 w-20 overflow-hidden rounded-sm bg-muted">
          <span className="block h-full bg-site-accent" style={{ width: `${score}%` }} />
        </span>
        <span className="text-xs text-muted-foreground">{fitBand(score)}</span>
      </span>
    </span>
  );
}

/** The table the agents' render_comparison action fills. It stays empty until they do. */
export function ComparisonTable() {
  const { value: comparison, isLoaded } = useStoredValue(STORAGE_KEYS.comparison, parseComparison);

  return (
    <section aria-labelledby="comparison-heading" className="mt-16">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="comparison-heading" className="text-3xl sm:text-4xl">Comparison</h2>
          {comparison?.question ? <p className="mt-1 text-muted-foreground">For: {comparison.question}</p> : null}
        </div>
        {comparison ? (
          <Button variant="outline" onClick={() => removeStoredValue(STORAGE_KEYS.comparison)}>Clear table</Button>
        ) : null}
      </div>
      {!isLoaded ? <p role="status" className="text-muted-foreground">Loading…</p> : null}
      {isLoaded && !comparison ? (
        <p data-testid="comparison-empty" className="border-t border-line-strong py-8 text-muted-foreground">
          Nothing to compare yet. Ask Scout about roles above. Every value in this table comes from a
          company&apos;s own careers agent.
        </p>
      ) : null}
      {comparison ? (
        <div className="comparison-scroll border-t border-line-strong">
          <table data-testid="comparison-table" className="comparison-table w-full border-collapse text-left text-sm">
            <thead>
              <tr>
                {COLUMNS.map((column) => (
                  <th key={column} scope="col" className="border-b border-border py-3 pr-4 font-medium text-muted-foreground">{column}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {comparison.rows.map((row) => (
                <tr key={`${row.company}:${row.role_slug}`} className="align-top">
                  <th scope="row" className="border-b border-border py-4 pr-4 font-heading text-xl font-normal">{row.company_name}</th>
                  <td data-label="Role" className="border-b border-border py-4 pr-4">
                    <span className="block font-medium">{row.role_title}</span>
                    <span className="block text-muted-foreground">{row.location ?? ""}</span>
                    <span className="text-xs text-muted-foreground">{row.role_slug}</span>
                  </td>
                  <td data-label="Salary range" className="border-b border-border py-4 pr-4 font-medium tabular-nums">{row.salary_range ?? "Not stated"}</td>
                  <td data-label="Remote" className="border-b border-border py-4 pr-4">{yesNo(row.remote)}</td>
                  <td data-label="Visa sponsorship" className="border-b border-border py-4 pr-4">{yesNo(row.visa_sponsorship)}</td>
                  <td data-label="Fit" className="border-b border-border py-4 pr-4"><FitCell score={row.fit_score} /></td>
                  <td data-label="Gaps" className="border-b border-border py-4">{row.gaps?.length ? row.gaps.join(", ") : "None listed"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
