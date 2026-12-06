import type { Metadata } from "next";
import Link from "next/link";

import { Band } from "@/components/site/Band";
import { PageHead } from "@/components/site/PageHead";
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

const SPLIT = "grid gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]";

export default async function HowItWorksPage() {
  const site = await requireSiteKind("scout");
  const companies = companyLinks(process.env);

  return (
    <PageShell site={site}>
      <article>
        <PageHead title="How it works">
          OpenRoles follows the Open Agentic Web profile: agent networks are public data, they run in the
          visitor&apos;s browser, and one site can load another site&apos;s agents with the visitor&apos;s consent.
        </PageHead>
        <Band className="grid gap-y-16 [&_h2]:text-4xl [&_h2]:leading-none">
        <section className={SPLIT}>
        <h2>What happens when you ask</h2>
        <ol className="max-w-3xl">
          {FLOW.map((step, index) => (
            <li key={step} className="grid grid-cols-[3rem_1fr] items-baseline pb-6">
              <span aria-hidden="true" className="font-heading text-4xl leading-none text-site-accent">{index + 1}</span>
              <span className="text-lg">{step}</span>
            </li>
          ))}
        </ol>
        </section>
        <section className={SPLIT}>
        <h2>Who can see what</h2>
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Who can see what">
          <table className="board w-full min-w-[600px] border-collapse">
            <thead>
              <tr>
                <th scope="col">Party</th>
                <th scope="col">Sees</th>
                <th scope="col">Never sees</th>
              </tr>
            </thead>
            <tbody>
              {PARTIES.map((party) => (
                <tr key={party.who}>
                  <th scope="row" className="min-w-40 font-heading text-2xl leading-tight font-normal">{party.who}</th>
                  <td>{party.sees}</td>
                  <td>{party.never}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </section>
        <section className={SPLIT}>
        <h2>Limits you should know</h2>
        <ul className="grid max-w-3xl list-[square] gap-2 pl-5 text-lg marker:text-site-accent">
          <li>The request Scout sends a company is ordinary text. Scout is instructed never to put personal details in it, and the consent card shows it before anything is sent.</li>
          <li>Per message, the runtime allows four company calls, one per company, and about 90 seconds.</li>
          <li>The assistant only runs while this tab is open.</li>
          <li>The three companies are fictional demos. No real application is filed.</li>
        </ul>
        </section>
        <section className={SPLIT}>
        <h2>Inspect it yourself</h2>
        <ul className="grid gap-2 text-lg [&_a]:decoration-site-accent [&_a]:decoration-2">
          <li><a className="underline underline-offset-4" href="/agent-manifest.json">Scout&apos;s agent manifest</a></li>
          {companies.map((company) => (
            <li key={company.origin}>
              <a className="underline underline-offset-4" href={`${company.origin}/agent-manifest.json`}>{company.name}&apos;s agent manifest</a>
            </li>
          ))}
          <li><Link className="underline underline-offset-4" href="/conformance">Live conformance checks</Link></li>
        </ul>
        </section>
        </Band>
      </article>
    </PageShell>
  );
}
