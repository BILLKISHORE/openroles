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

/** Roles as board slats, so pay, place and visa line up for comparison down the page. */
export function RoleList({ roles }: RoleListProps) {
  return (
    <ul className="zebra">
      {roles.map((role) => (
        <li key={role.slug} className="slat">
          <Link
            href={`/roles/${role.slug}`}
            className="grid gap-x-6 gap-y-2 px-4 py-5 sm:grid-cols-[minmax(0,5fr)_minmax(0,3fr)_minmax(0,2fr)] sm:px-5"
          >
            <span>
              <span className="block font-heading text-3xl leading-tight">
                {role.title}
              </span>
              <span className="mt-1 block text-sm text-muted-foreground">
                {role.team}, {seniorityLabel(role.seniority).toLowerCase()} level. Posted {formatPostedDate(role.posted_at)}.
              </span>
            </span>
            <span className="text-sm">
              <span className="block">{role.location}</span>
              <span className="mt-1 flex flex-wrap gap-x-3">
                <Flag isOn={role.remote} on="Remote" off="On-site or hybrid" />
                <Flag isOn={role.visa_sponsorship} on="Visa sponsorship" off="No visa sponsorship" />
              </span>
            </span>
            <span className="text-lg font-semibold tabular-nums sm:text-right">{formatSalaryRange(role)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
