import type { CSSProperties, ReactNode } from "react";
import type { Metadata } from "next";
import { Bricolage_Grotesque, Geist, Geist_Mono } from "next/font/google";

import { currentSite } from "@/lib/current-site";

import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Headings use Bricolage Grotesque for character; body text stays on Geist for long reading.
const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const site = await currentSite();
  return {
    title: site.name,
    description: site.tagline,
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
      className={`${geistSans.variable} ${geistMono.variable} ${bricolage.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
