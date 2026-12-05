import type { SiteConfig } from "@/lib/site";

interface SiteHeaderProps {
  site: SiteConfig;
}

export function SiteHeader({ site }: SiteHeaderProps) {
  return (
    <header className="border-b border-border">
      <div className="mx-auto flex w-full max-w-5xl items-center gap-3 px-4 py-4 sm:px-6">
        <span aria-hidden="true" className="size-3 rounded-sm bg-site-accent" />
        <span className="text-base font-semibold tracking-tight">{site.name}</span>
      </div>
    </header>
  );
}
