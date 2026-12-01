import type { Metadata } from "next";
import Link from "next/link";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";
import { ViewToggle } from "@/components/ViewToggle";
import rents from "@/data/rents.json";
import type { RentsFile } from "@/lib/types";

const { source } = rents as RentsFile;

// Absolute address for share-card links: set NEXT_PUBLIC_SITE_URL, or let Vercel supply its production URL.
const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

const SHARE_ALT = "Map of London's boroughs shaded by median one-bedroom rent, with the London-wide median.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "What a One-Bed Costs in London",
  description: `Median monthly rent for a one-bedroom home in each of London's 33 boroughs, ${source.period}, from official ONS figures.`,
  openGraph: {
    title: "What a One-Bed Costs in London",
    description: "Every London borough's median one-bed rent, mapped, ranked and compared.",
    type: "article",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: SHARE_ALT }],
  },
  twitter: { card: "summary_large_image", images: [{ url: "/og.png", alt: SHARE_ALT }] },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB">
      <body>
        <header className="site-header">
          <div className="wrap">
            <Link href="/" className="brand">London one-bed rents</Link>
            <ViewToggle />
          </div>
        </header>
        {children}
        <footer className="site-footer">
          <div className="wrap">
            Data: {source.publisher},{" "}
            <a href={source.url} rel="noopener noreferrer">{source.title}</a>. Crown copyright, Open Government Licence v3.0.
          </div>
        </footer>
      </body>
    </html>
  );
}
