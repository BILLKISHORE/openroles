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
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 sm:px-6">
        {children}
      </main>
      <SiteFooter site={site} />
    </>
  );
}
