"use client";

import Link from "next/link";

import { Button } from "@/components/ui/button";
import { type ShortlistItem, parseShortlist } from "@/lib/scout/comparison";
import { STORAGE_KEYS, useStoredValue } from "@/lib/scout/storage";

function keyOf(item: ShortlistItem): string {
  return `${item.company}:${item.role_slug}`;
}

export function ShortlistView() {
  const { value: items, isLoaded, save } = useStoredValue(STORAGE_KEYS.shortlist, parseShortlist);

  if (!isLoaded || !items) {
    return <p role="status" className="text-muted-foreground">Loading your shortlist from this browser…</p>;
  }
  if (items.length === 0) {
    return (
      <div className="border-t-2 border-foreground py-10">
        <h2 className="text-2xl font-semibold tracking-tight">Your shortlist is empty</h2>
        <p className="mt-2 text-muted-foreground">
          Ask Scout to &quot;save the best match to my shortlist&quot; after a search.
        </p>
        <Button asChild size="lg" className="mt-6"><Link href="/ask">Ask Scout</Link></Button>
      </div>
    );
  }
  return (
    <ul className="border-t-2 border-foreground">
      {items.map((item) => (
        <li key={keyOf(item)} className="flex flex-wrap items-start justify-between gap-4 border-b border-border py-5">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-site-accent">{item.company_name}</p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight">{item.role_title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {[item.salary_range, item.fit_score === undefined ? null : `Fit ${item.fit_score}`, item.note].filter(Boolean).join(" · ")}
            </p>
          </div>
          <Button variant="outline" onClick={() => save(items.filter((other) => keyOf(other) !== keyOf(item)))} aria-label={`Remove ${item.role_title} at ${item.company_name}`}>
            Remove
          </Button>
        </li>
      ))}
    </ul>
  );
}
