import type { SiteConfig } from "@/lib/site";

interface ScoutHomeProps {
  site: SiteConfig;
}

export function ScoutHome({ site }: ScoutHomeProps) {
  return (
    <section aria-labelledby="hero-heading" className="py-14 sm:py-20">
      <p className="text-sm font-semibold uppercase tracking-[0.14em] text-site-accent">Candidate site</p>
      <h1 id="hero-heading" className="mt-4 max-w-4xl text-5xl font-semibold leading-[1.02] tracking-tight text-balance sm:text-7xl">
        {site.tagline}
      </h1>
      <p className="mt-6 max-w-2xl text-lg text-muted-foreground">
        Fill in a profile, ask a question, and Scout asks each company&apos;s own careers agent. Your
        name, email, phone and CV stay in this browser.
      </p>
    </section>
  );
}
