import type { Metadata } from "next";
import Link from "next/link";

import { PageShell } from "@/components/site/PageShell";
import { companyLinks } from "@/lib/companies";
import { requireSiteKind } from "@/lib/require-site";

export const metadata: Metadata = { title: "How it works" };

const PARTIES = [
  { who: "Scout's agents", sees: "Your messages, and the shareable profile fields: skills, years, location, remote preference, visa need and salary floor.", never: "Your name, email, phone or CV. No action they can call returns them." },
  { who: "A company's agents", sees: "Only the one-sentence request Scout writes, after you allow that company. They run in your browser.", never: "This chat, your key, or any private field. Private context is denied across sites by default." },
  { who: "The AI provider", sees: "The messages and tool results of the agents above. By default that is this site's own proxy to Anthropic, with a daily allowance. With your own key, it is the provider you pick.", never: "Your name, email, phone or CV, because no agent ever holds them." },
  { who: "A company's server", sees: "Role searches and fit checks with shareable fields. When you apply, the name, email and note you type into its own form.", never: "Anything before you allow that company, and no application until you confirm it in its window." },
];

const FLOW = [
  "Each company publishes a small file, agent-manifest.json, and a network file that describes its careers agents. They are plain data, like page source.",
  "When you ask Scout something, its agents run in your browser. To ask a company, Scout shows a consent card naming the company and the request.",
  "After you allow it, your browser fetches that company's agent files and runs them locally. They read live role data through actions the company shares with Scout.",
  "To apply, the company's own window opens. You check the role and the exact fields, type your details there, and confirm. Scout gets back only a reference number.",
];

export default async function HowItWorksPage() {
  const site = await requireSiteKind("scout");
  const companies = companyLinks(process.env);

  return (
    <PageShell site={site}>
      <article className="max-w-4xl py-12 sm:py-16">
        <h1 className="text-5xl font-semibold tracking-tight sm:text-6xl">How it works</h1>
        <p className="mt-4 text-lg text-muted-foreground">
          OpenRoles follows the Open Agentic Web profile: agent networks are public data, they run in the
          visitor&apos;s browser, and one site can load another site&apos;s agents with the visitor&apos;s consent.
        </p>

        <h2 className="mt-12 text-3xl font-semibold tracking-tight">What happens when you ask</h2>
        <ol className="mt-6 border-t-2 border-foreground">
          {FLOW.map((step, index) => (
            <li key={step} className="grid grid-cols-[2.5rem_1fr] border-b border-border py-4">
              <span aria-hidden="true" className="font-heading text-xl font-semibold text-site-accent">{index + 1}</span>
              <span>{step}</span>
            </li>
          ))}
        </ol>

        <h2 className="mt-12 text-3xl font-semibold tracking-tight">Who can see what</h2>
        <div className="mt-6 overflow-x-auto border-t-2 border-foreground" tabIndex={0} role="region" aria-label="Who can see what">
          <table className="w-full min-w-[640px] border-collapse text-left">
            <thead>
              <tr className="text-sm text-muted-foreground">
                <th scope="col" className="border-b border-border py-3 pr-4 font-medium">Party</th>
                <th scope="col" className="border-b border-border py-3 pr-4 font-medium">Sees</th>
                <th scope="col" className="border-b border-border py-3 font-medium">Never sees</th>
              </tr>
            </thead>
            <tbody>
              {PARTIES.map((party) => (
                <tr key={party.who} className="align-top">
                  <th scope="row" className="border-b border-border py-4 pr-4 font-heading font-semibold">{party.who}</th>
                  <td className="border-b border-border py-4 pr-4">{party.sees}</td>
                  <td className="border-b border-border py-4">{party.never}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h2 className="mt-12 text-3xl font-semibold tracking-tight">Limits you should know</h2>
        <ul className="mt-4 grid list-disc gap-2 pl-5">
          <li>The request Scout sends a company is ordinary text. Scout is instructed never to put personal details in it, and the consent card shows it before anything is sent.</li>
          <li>Per message, the runtime allows four company calls, one per company, and about 90 seconds.</li>
          <li>The assistant only runs while this tab is open.</li>
          <li>The three companies are fictional demos. No real application is filed.</li>
        </ul>

        <h2 className="mt-12 text-3xl font-semibold tracking-tight">Inspect it yourself</h2>
        <ul className="mt-4 grid gap-2">
          <li><a className="underline underline-offset-4" href="/agent-manifest.json">Scout&apos;s agent manifest</a></li>
          {companies.map((company) => (
            <li key={company.origin}>
              <a className="underline underline-offset-4" href={`${company.origin}/agent-manifest.json`}>{company.name}&apos;s agent manifest</a>
            </li>
          ))}
          <li><Link className="underline underline-offset-4" href="/conformance">Live conformance checks</Link></li>
        </ul>
      </article>
    </PageShell>
  );
}
