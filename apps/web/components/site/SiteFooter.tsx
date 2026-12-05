import { DEMO_COMPANY_LABEL, type SiteConfig } from "@/lib/site";

interface SiteFooterProps {
  site: SiteConfig;
}

export function SiteFooter({ site }: SiteFooterProps) {
  return (
    <footer className="mt-auto border-t border-border">
      <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-sm text-muted-foreground sm:px-6">
        <span>{site.name}</span>
        {site.kind === "company" ? <span data-testid="demo-label">{DEMO_COMPANY_LABEL}</span> : null}
      </div>
    </footer>
  );
}
