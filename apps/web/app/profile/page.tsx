import type { Metadata } from "next";

import { ProfileForm } from "@/components/scout/ProfileForm";
import { Band } from "@/components/site/Band";
import { PageHead } from "@/components/site/PageHead";
import { PageShell } from "@/components/site/PageShell";
import { requireSiteKind } from "@/lib/require-site";

export const metadata: Metadata = { title: "Your profile" };

export default async function ProfilePage() {
  const site = await requireSiteKind("scout");

  return (
    <PageShell site={site}>
      <PageHead id="profile-heading" title="Your profile">
        Saved in this browser only. There is no account and no server copy.
      </PageHead>
      <Band>
        <section aria-labelledby="profile-heading">
          <ProfileForm />
        </section>
      </Band>
    </PageShell>
  );
}
