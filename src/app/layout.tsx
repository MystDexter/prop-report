import type { Metadata } from "next";
import Link from "next/link";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";
import { ViewToggle } from "@/components/ViewToggle";
import rents from "@/data/rents.json";
import earnings from "@/data/earnings.json";
import type { RentsFile } from "@/lib/types";
import { author } from "@/lib/site";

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
            <Link href="/" className="brand">London rents</Link>
            <ViewToggle />
          </div>
        </header>
        {children}
        <footer className="site-footer">
          <div className="wrap footer-row">
            <p>
              Data: {source.publisher},{" "}
              <a href={source.url} rel="noopener noreferrer">{source.title}</a>. Pay:{" "}
              <a href={earnings.source.url} rel="noopener noreferrer">ONS Annual Survey of Hours and Earnings</a>, {earnings.source.edition}. Journey times: Powered by TfL Open Data. Boundaries: ONS Open Geography Portal.
              Contains OS data © Crown copyright and database right 2025. Open Government Licence v3.0.
            </p>
            <p className="credit">
              Made by {author.name}
              {author.linkedin && (
                <a href={author.linkedin} rel="me noopener noreferrer" target="_blank" aria-label={`${author.name} on LinkedIn`}>
                  <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.6 5.9h2.2V13H3.6zM4.7 2.5a1.3 1.3 0 1 1 0 2.6 1.3 1.3 0 0 1 0-2.6zM7.2 5.9h2.1v1c.3-.6 1-1.2 2.2-1.2 2.3 0 2.7 1.5 2.7 3.5V13H12V9.6c0-.8 0-1.9-1.2-1.9s-1.3.9-1.3 1.8V13H7.2z" /></svg>
                </a>
              )}
              {author.github && (
                <a href={author.github} rel="me noopener noreferrer" target="_blank" aria-label={`${author.name} on GitHub`}>
                  <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 .2a8 8 0 0 0-2.5 15.6c.4 0 .5-.2.5-.4v-1.4c-2.2.5-2.7-1-2.7-1-.4-.9-.9-1.2-.9-1.2-.7-.5.1-.5.1-.5.8.1 1.2.8 1.2.8.7 1.3 1.9.9 2.4.7 0-.5.3-.9.5-1.1-1.8-.2-3.6-.9-3.6-4 0-.9.3-1.6.8-2.1-.1-.2-.4-1 .1-2.1 0 0 .7-.2 2.2.8a7.4 7.4 0 0 1 4 0c1.5-1 2.2-.8 2.2-.8.4 1.1.2 1.9.1 2.1.5.6.8 1.3.8 2.1 0 3.1-1.9 3.8-3.6 4 .3.3.6.8.6 1.5v2.2c0 .2.1.5.6.4A8 8 0 0 0 8 .2z" /></svg>
                </a>
              )}
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
