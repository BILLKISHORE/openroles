/**
 * The product's mechanic, drawn as a ticket: the body is the one-line request a company
 * receives, and the stub below the tear line is what never leaves the browser. The values
 * are a labelled example.
 */

const SENT = [
  { label: "Skills", value: "React, TypeScript, Node.js" },
  { label: "Experience", value: "5 years" },
  { label: "Location", value: "Chennai, India" },
  { label: "Visa", value: "Needs sponsorship" },
];

const KEPT = ["Name", "Email", "Phone", "CV file"];

interface RequestSlipProps {
  className?: string;
}

export function RequestSlip({ className }: RequestSlipProps) {
  return (
    <figure className={`ticket on-paper flex flex-col overflow-hidden rounded-xl ${className ?? ""}`}>
      <figcaption className="flex items-baseline justify-between gap-4 px-6 pt-5 text-sm">
        <span className="font-medium">What a company receives</span>
        <span className="text-muted-foreground">Example</span>
      </figcaption>
      <p className="px-6 pt-4 font-heading text-4xl leading-[1.05]">
        &ldquo;Remote React roles that sponsor visas, above $80k.&rdquo;
      </p>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-5 px-6 pt-7 pb-8">
        {SENT.map((field) => (
          <div key={field.label}>
            <dt className="text-sm text-muted-foreground">{field.label}</dt>
            <dd className="text-lg leading-snug font-medium">{field.value}</dd>
          </div>
        ))}
      </dl>
      <div className="band-ink flex h-[var(--stub)] flex-col justify-center border-t-2 border-dashed border-paper px-6">
        <p className="text-sm font-medium">Stays in your browser</p>
        <ul className="mt-1 flex flex-wrap gap-x-5 text-muted-foreground">
          {KEPT.map((item) => (
            <li key={item} className="line-through decoration-2">{item}</li>
          ))}
        </ul>
      </div>
    </figure>
  );
}
