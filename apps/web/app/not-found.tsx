import Link from "next/link";

export default function NotFound() {
  return (
    <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-4 py-24 sm:px-6">
      <h1 className="text-4xl font-semibold tracking-tight">Page not found</h1>
      <p className="mt-4 text-lg text-muted-foreground">That page does not exist on this site, or the role has closed.</p>
      <Link href="/" className="mt-8 inline-block font-medium underline decoration-site-accent decoration-2 underline-offset-4">
        Back to the home page
      </Link>
    </main>
  );
}
