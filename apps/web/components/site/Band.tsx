import type { ReactNode } from "react";

import { cn } from "cn";

type BandTone = "paper" | "tint" | "field" | "ink";

interface BandProps {
  tone?: BandTone;
  className?: string;
  children: ReactNode;
}

const TONE_CLASS: Record<BandTone, string> = {
  paper: "",
  tint: "band-tint",
  field: "band-field",
  ink: "band-ink",
};

/** One full-width field of colour. Pages are bands stacked edge to edge (docs/STYLE.md). */
export function Band({ tone = "paper", className, children }: BandProps) {
  return (
    <div className={TONE_CLASS[tone]}>
      <div className={cn("wrap py-14 sm:py-20", className)}>{children}</div>
    </div>
  );
}
