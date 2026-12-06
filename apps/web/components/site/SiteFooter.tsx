import { DEMO_COMPANY_LABEL, type SiteConfig } from "@/lib/site";

interface SiteFooterProps {
  site: SiteConfig;
}

export function SiteFooter({ site }: SiteFooterProps) {
  return (
    <footer className="mt-auto">
      <div className="wrap flex flex-wrap items-center justify-between gap-2 py-8 text-sm text-muted-foreground">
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
