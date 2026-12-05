import type { Metadata } from "next";

import { ProfileForm } from "@/components/scout/ProfileForm";
import { PageShell } from "@/components/site/PageShell";
import { requireSiteKind } from "@/lib/require-site";

export const metadata: Metadata = { title: "Your profile" };

export default async function ProfilePage() {
  const site = await requireSiteKind("scout");

  return (
    <PageShell site={site}>
      <section aria-labelledby="profile-heading" className="max-w-3xl py-12 sm:py-16">
        <h1 id="profile-heading" className="text-5xl font-semibold tracking-tight sm:text-6xl">Your profile</h1>
        <p className="mt-3 mb-10 text-lg text-muted-foreground">
          Saved in this browser only. There is no account and no server copy.
        </p>
        <ProfileForm />
      </section>
    </PageShell>
  );
}
