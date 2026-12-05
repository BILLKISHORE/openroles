/**
 * The product's mechanic, shown as it is: the one-line request a company receives, next
 * to the details that never leave the browser. The values are a labelled example.
 */

const SENT = [
  { label: "Skills", value: "React, TypeScript, Node.js" },
  { label: "Experience", value: "5 years" },
  { label: "Location", value: "Chennai, India" },
  { label: "Visa", value: "Needs sponsorship" },
];

const KEPT = ["Name", "Email", "Phone", "CV file"];

export function RequestSlip() {
  return (
    <figure className="relative">
      <div aria-hidden="true" className="absolute inset-0 translate-x-3 translate-y-3 rounded-xl border border-border bg-surface" />
      <div className="relative rounded-xl border border-line-strong bg-card shadow-slip">
        <figcaption className="flex items-center justify-between border-b border-border px-5 py-3 text-sm">
          <span className="font-medium">What a company receives</span>
          <span className="text-muted-foreground">Example</span>
        </figcaption>
        <p className="border-b border-border px-5 py-4 font-heading text-2xl leading-snug">
          &ldquo;Remote React roles that sponsor visas, above $80k.&rdquo;
        </p>
        <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-2 px-5 py-4 text-sm">
          {SENT.map((field) => (
            <div key={field.label} className="contents">
              <dt className="text-muted-foreground">{field.label}</dt>
              <dd className="font-medium">{field.value}</dd>
            </div>
          ))}
        </dl>
        <div className="rounded-b-xl border-t border-dashed border-input bg-surface px-5 py-4">
          <p className="text-sm font-medium">Stays in your browser</p>
          <ul className="mt-2 flex flex-wrap gap-2 text-sm text-muted-foreground">
            {KEPT.map((item) => (
              <li key={item} className="rounded-md border border-border bg-background px-2.5 py-1 line-through decoration-muted-foreground/60">
                {item}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </figure>
  );
}
