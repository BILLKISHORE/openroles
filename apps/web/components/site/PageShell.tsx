import type { ReactNode } from "react";

import type { SiteConfig } from "@/lib/site";

import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";

interface PageShellProps {
  site: SiteConfig;
  children: ReactNode;
}

export function PageShell({ site, children }: PageShellProps) {
  return (
    <>
      <SiteHeader site={site} />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter site={site} />
    </>
  );
}
