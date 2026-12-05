export default function Loading() {
  return (
    <div role="status" aria-live="polite" className="mx-auto w-full max-w-6xl px-4 py-24 sm:px-6">
      <span className="sr-only">Loading</span>
      <div aria-hidden="true" className="grid gap-4">
        <div className="h-4 w-40 animate-pulse rounded bg-muted" />
        <div className="h-14 w-3/4 animate-pulse rounded bg-muted" />
        <div className="h-5 w-1/2 animate-pulse rounded bg-muted" />
      </div>
    </div>
  );
}
