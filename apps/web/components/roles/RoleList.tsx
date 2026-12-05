import Link from "next/link";

import { formatPostedDate, formatSalaryRange, seniorityLabel } from "@/lib/careers/format";
import type { RoleSummary } from "@/lib/careers/types";

interface RoleListProps {
  roles: readonly RoleSummary[];
}

function Flag({ isOn, on, off }: { isOn: boolean; on: string; off: string }) {
  return (
    <span className={isOn ? "font-medium text-foreground" : "text-muted-foreground"}>
      {isOn ? on : off}
    </span>
  );
}

/** Roles as ruled rows, so pay, place and visa line up for comparison down the page. */
export function RoleList({ roles }: RoleListProps) {
  return (
    <ul className="border-t-2 border-foreground">
      {roles.map((role) => (
        <li key={role.slug} className="border-b border-border">
          <Link
            href={`/roles/${role.slug}`}
            className="group grid gap-x-6 gap-y-2 py-5 transition-colors hover:bg-muted/60 sm:grid-cols-[minmax(0,5fr)_minmax(0,3fr)_minmax(0,2fr)] sm:px-3"
          >
            <span>
              <span className="block font-heading text-xl font-semibold tracking-tight decoration-site-accent decoration-2 underline-offset-4 group-hover:underline">
                {role.title}
              </span>
              <span className="mt-1 block text-sm text-muted-foreground">
                {role.team} · {seniorityLabel(role.seniority)} · Posted {formatPostedDate(role.posted_at)}
              </span>
            </span>
            <span className="text-sm">
              <span className="block">{role.location}</span>
              <span className="mt-1 flex flex-wrap gap-x-3">
                <Flag isOn={role.remote} on="Remote" off="On-site or hybrid" />
                <Flag isOn={role.visa_sponsorship} on="Visa sponsorship" off="No visa sponsorship" />
              </span>
            </span>
            <span className="font-mono text-base tabular-nums sm:text-right">{formatSalaryRange(role)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
