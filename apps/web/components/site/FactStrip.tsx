interface Fact {
  label: string;
  value: string;
}

interface FactStripProps {
  facts: readonly Fact[];
  label: string;
}

/** Boarding-pass fields: a small label directly above a large value, with no boxes. */
export function FactStrip({ facts, label }: FactStripProps) {
  return (
    <dl aria-label={label} className="flex flex-wrap gap-x-16 gap-y-6 border-t border-rule pt-7">
      {facts.map((fact) => (
        <div key={fact.label} className="min-w-0">
          <dt className="text-sm">{fact.label}</dt>
          <dd className="mt-1 font-heading text-3xl leading-none break-words sm:text-5xl">{fact.value}</dd>
        </div>
      ))}
    </dl>
  );
}
