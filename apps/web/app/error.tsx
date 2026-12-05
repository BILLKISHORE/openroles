"use client";

import { Button } from "@/components/ui/button";

interface ErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function ErrorPage({ reset }: ErrorPageProps) {
  return (
    <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-4 py-24 sm:px-6">
      <h1 className="text-4xl font-semibold tracking-tight">This page could not load</h1>
      <p className="mt-4 text-lg text-muted-foreground">
        The careers service did not answer. Your data is safe and nothing was sent. Try again in a
        moment.
      </p>
      <Button size="lg" className="mt-8" onClick={reset}>
        Try again
      </Button>
    </main>
  );
}
