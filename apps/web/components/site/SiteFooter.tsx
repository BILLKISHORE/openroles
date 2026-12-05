import { DEMO_COMPANY_LABEL, type SiteConfig } from "@/lib/site";

interface SiteFooterProps {
  site: SiteConfig;
}

export function SiteFooter({ site }: SiteFooterProps) {
  return (
    <footer className="mt-auto border-t border-border">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-6 text-sm text-muted-foreground sm:px-6">
        <span>{site.name}</span>
        {site.kind === "company" ? (
          <strong data-testid="demo-label" className="font-medium text-foreground">
            {DEMO_COMPANY_LABEL}
          </strong>
        ) : (
          <span>An entry for the Open Agentic Web Challenge. Company sites are fictional demos.</span>
        )}
      </div>
    </footer>
  );
}
