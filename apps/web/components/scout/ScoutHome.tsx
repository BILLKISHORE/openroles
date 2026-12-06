import type { CSSProperties } from "react";
import Link from "next/link";

import { Band } from "@/components/site/Band";
import { Button } from "@/components/ui/button";
import type { CompanyLink } from "@/lib/companies";
import type { SiteConfig } from "@/lib/site";

import { RequestSlip } from "./RequestSlip";

interface ScoutHomeProps {
  site: SiteConfig;
  companies: readonly CompanyLink[];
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

/** The label column and the content column every band below the hero shares. */
const SPLIT = "grid gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]";

export function ScoutHome({ site, companies }: ScoutHomeProps) {
  return (
    <>
      <Band tone="field" className="pt-8 sm:pt-12">
        <section aria-labelledby="hero-heading" className="grid gap-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <div className="lg:pb-6">
            <h1 id="hero-heading" className="text-5xl leading-[0.98] text-balance sm:text-7xl">
              {site.tagline}
            </h1>
            <p className="mt-7 max-w-xl text-lg">
              Every company publishes its own careers agents on its own website. Scout runs them in your
              browser, with your consent, and lines the answers up.
            </p>
            <p className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-3">
              <Button asChild size="lg"><Link href="/profile">Start with your profile</Link></Button>
              <Link href="/ask" className="font-medium underline decoration-2 underline-offset-4">or ask Scout a question</Link>
            </p>
          </div>
          {/* On wide screens the stub hangs below the field, over the edge of the next band. */}
          <RequestSlip className="lg:mb-[calc(-5rem-var(--stub))] lg:self-end" />
        </section>
      </Band>

      <Band className="lg:pt-40">
        <section aria-labelledby="steps-heading" className={SPLIT}>
          <h2 id="steps-heading" className="text-4xl leading-none sm:text-5xl">How a search works</h2>
          <ol className="grid max-w-2xl gap-9">
            {STEPS.map((step) => (
              <li key={step.title}>
                <h3 className="font-sans text-xl font-semibold tracking-normal">{step.title}</h3>
                <p className="mt-1.5 text-lg text-muted-foreground">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>
      </Band>

      <Band tone="tint">
        <section aria-labelledby="companies-heading" className={SPLIT}>
          <h2 id="companies-heading" className="text-4xl leading-none sm:text-5xl">Companies Scout can ask today</h2>
          <ul className="grid gap-1">
            {companies.map((company) => (
              <li key={company.origin} className="slat bg-paper" style={{ "--slat-color": company.color } as CSSProperties}>
                <a
                  href={company.origin}
                  className="grid gap-x-6 gap-y-1 border-l-8 border-[var(--slat-color)] px-5 py-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-baseline"
                >
                  <span className="font-heading text-3xl leading-tight">{company.name}</span>
                  <span className="text-sm text-muted-foreground">Demo company: fictional data</span>
                  <span className="text-sm text-muted-foreground sm:col-span-2">{new URL(company.origin).host}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      </Band>

      <Band tone="ink">
        <section aria-labelledby="privacy-heading" className={SPLIT}>
          <h2 id="privacy-heading" className="text-4xl leading-none sm:text-5xl">The privacy promise</h2>
          <div className="max-w-2xl">
            <ul className="grid gap-7">
              {PROMISES.map((promise) => (
                <li key={promise.never}>
                  <strong className="block text-xl font-semibold">{promise.never}</strong>
                  <span className="mt-1 block text-lg text-muted-foreground">{promise.detail}</span>
                </li>
              ))}
            </ul>
            <p className="mt-10">
              <Link href="/how-it-works" className="font-medium underline decoration-2 underline-offset-4">Read how it works and what each party can see</Link>
            </p>
          </div>
        </section>
      </Band>
    </>
  );
}
