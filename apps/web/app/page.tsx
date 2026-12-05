import { CompanyHome } from "@/components/company/CompanyHome";
import { ScoutHome } from "@/components/scout/ScoutHome";
import { PageShell } from "@/components/site/PageShell";
import { companyLinks } from "@/lib/companies";
import { currentSite } from "@/lib/current-site";

export default async function HomePage() {
  const site = await currentSite();

  return (
    <PageShell site={site}>
      {site.kind === "company" ? <CompanyHome site={site} /> : <ScoutHome site={site} companies={companyLinks(process.env)} />}
    </PageShell>
  );
}
