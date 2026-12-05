import Link from "next/link";

import { Button } from "@/components/ui/button";
import type { SiteConfig } from "@/lib/site";

interface ScoutHomeProps {
  site: SiteConfig;
  companies: readonly { name: string; origin: string }[];
}

const STEPS = [
  { title: "Fill a profile", text: "Skills, years, location and visa need. Your CV can pre-fill it, read in your browser only." },
  { title: "Ask once", text: "Scout asks each company's own careers agent. You allow each company on its own card first." },
  { title: "Compare and apply", text: "One table: pay, remote, visa, fit and gaps. You apply in the company's own window." },
];

const PROMISES = [
  { never: "Your name, email and phone", detail: "stay in this browser. No agent action can read them." },
  { never: "Your CV file and its text", detail: "are read on this device and never uploaded or sent to an AI model." },
  { never: "A company", detail: "sees only your skills, years, location and visa need, and only after you allow it." },
];

export function ScoutHome({ site, companies }: ScoutHomeProps) {
  return (
    <>
      <section aria-labelledby="hero-heading" className="grid gap-10 py-14 sm:py-20 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)] lg:items-end">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.14em] text-site-accent">A hiring network with no job board</p>
          <h1 id="hero-heading" className="mt-4 text-5xl font-semibold leading-[1.02] tracking-tight text-balance sm:text-7xl">
            {site.tagline}
          </h1>
          <p className="mt-6 max-w-xl text-lg text-muted-foreground">
            Every company publishes its own careers agents on its own website. Scout runs them in your
            browser, with your consent, and lines the answers up.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg"><Link href="/profile">Start with your profile</Link></Button>
            <Button asChild size="lg" variant="outline"><Link href="/ask">Ask Scout</Link></Button>
          </div>
        </div>
        <div className="border-t-2 border-foreground">
          <h2 className="py-3 text-sm font-medium text-muted-foreground">Companies Scout can ask today</h2>
          <ul>
            {companies.map((company) => (
              <li key={company.origin} className="border-t border-border py-3">
                <a href={company.origin} className="font-heading text-xl font-semibold tracking-tight underline-offset-4 decoration-site-accent decoration-2 hover:underline">
                  {company.name}
                </a>
                <span className="block text-sm text-muted-foreground">Demo company: fictional data</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="steps-heading" className="border-t-2 border-foreground py-12">
        <h2 id="steps-heading" className="text-3xl font-semibold tracking-tight sm:text-4xl">How a search works</h2>
        <ol className="mt-8 grid gap-8 md:grid-cols-3">
          {STEPS.map((step) => (
            <li key={step.title}>
              <h3 className="text-xl font-semibold tracking-tight">{step.title}</h3>
              <p className="mt-2 text-muted-foreground">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="privacy-heading" className="rounded-lg bg-foreground px-6 py-10 text-background sm:px-10">
        <h2 id="privacy-heading" className="text-3xl font-semibold tracking-tight sm:text-4xl">The privacy promise</h2>
        <ul className="mt-6 grid gap-5 md:grid-cols-3">
          {PROMISES.map((promise) => (
            <li key={promise.never}>
              <strong className="block text-lg">{promise.never}</strong>
              <span className="opacity-80">{promise.detail}</span>
            </li>
          ))}
        </ul>
        <p className="mt-8">
          <Link href="/how-it-works" className="font-medium underline underline-offset-4">Read how it works and what each party can see</Link>
        </p>
      </section>
    </>
  );
}
