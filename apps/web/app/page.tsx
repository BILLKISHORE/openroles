import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { currentSite } from "@/lib/current-site";

const INTRO = {
  scout:
    "Fill in a profile, ask a question, and Scout asks each company's own careers agent. Your name, email, phone and CV stay in this browser.",
  company:
    "Browse our open roles and ask our careers agent about them. Other agent sites can ask it too, with their visitor's consent.",
} as const;

export default async function HomePage() {
  const site = await currentSite();

  return (
    <>
      <SiteHeader site={site} />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-16 sm:px-6 sm:py-24">
        <p className="text-sm font-medium text-site-accent">
          {site.kind === "scout" ? "Candidate site" : "Careers"}
        </p>
        <h1 className="mt-3 max-w-3xl text-4xl font-semibold tracking-tight text-balance sm:text-6xl">
          {site.tagline}
        </h1>
        <p className="mt-6 max-w-2xl text-lg text-muted-foreground">{INTRO[site.kind]}</p>
      </main>
      <SiteFooter site={site} />
    </>
  );
}
