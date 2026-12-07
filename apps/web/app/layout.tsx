import type { CSSProperties, ReactNode } from "react";
import type { Metadata } from "next";
import { Instrument_Serif, Inter } from "next/font/google";

import { currentOrigin, currentSite } from "@/lib/current-site";

import "./globals.css";

// The same pairing as the autoreply site: Inter for text, Instrument Serif for headings.
const sans = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

const display = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-instrument-serif",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const [site, origin] = await Promise.all([currentSite(), currentOrigin()]);
  return {
    metadataBase: new URL(origin),
    title: { default: site.name, template: `%s | ${site.shortName}` },
    description: site.tagline,
    alternates: { canonical: "./" },
    openGraph: {
      type: "website",
      siteName: site.name,
      title: site.name,
      description: site.tagline,
      url: "./",
    },
    twitter: { card: "summary_large_image", title: site.name, description: site.tagline },
  };
}

interface RootLayoutProps {
  children: ReactNode;
}

export default async function RootLayout({ children }: RootLayoutProps) {
  const site = await currentSite();
  const accent = {
    "--site-accent-light": site.accent.light,
    "--site-accent-dark": site.accent.dark,
  } as CSSProperties;

  return (
    <html
      lang="en"
      data-site={site.id}
      style={accent}
      className={`${sans.variable} ${display.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
