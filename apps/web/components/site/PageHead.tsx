import type { ReactNode } from "react";

interface PageHeadProps {
  id?: string;
  title: string;
  children?: ReactNode;
}

/** The title band of an inner page. It continues the header's colour field. */
export function PageHead({ id, title, children }: PageHeadProps) {
  return (
    <div className="band-field">
      <div className="wrap pt-10 pb-12 sm:pt-14 sm:pb-16">
        <h1 id={id} className="text-5xl leading-none text-balance sm:text-7xl">{title}</h1>
        {children ? <p className="mt-5 max-w-2xl text-lg">{children}</p> : null}
      </div>
    </div>
  );
}
