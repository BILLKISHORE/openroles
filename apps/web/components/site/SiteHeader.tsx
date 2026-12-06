import Link from "next/link";

import type { SiteConfig } from "@/lib/site";

interface SiteHeaderProps {
  site: SiteConfig;
}

interface NavItem {
  href: string;
  label: string;
}

const NAV: Record<SiteConfig["kind"], readonly NavItem[]> = {
  company: [
    { href: "/roles", label: "Open roles" },
    { href: "/#assistant", label: "Ask our agent" },
  ],
  scout: [
    { href: "/profile", label: "Profile" },
    { href: "/ask", label: "Ask" },
    { href: "/shortlist", label: "Shortlist" },
    { href: "/how-it-works", label: "How it works" },
    { href: "/conformance", label: "Conformance" },
  ],
};

export function SiteHeader({ site }: SiteHeaderProps) {
  return (
    <header className="band-field">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-md focus:bg-paper focus:px-3 focus:py-2 focus:text-ink"
      >
        Skip to content
      </a>
      <div className="wrap flex flex-wrap items-center justify-between gap-x-8 gap-y-2 py-5">
        <Link href="/" className="font-heading text-2xl leading-none">
          {site.shortName}
        </Link>
        <nav aria-label="Main">
          <ul className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm font-medium">
            {NAV[site.kind].map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="underline-offset-8 decoration-2 hover:underline"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}
