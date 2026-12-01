import type { Metadata } from "next";
import Link from "next/link";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";
import { ViewToggle } from "@/components/ViewToggle";
import rents from "@/data/rents.json";
import type { RentsFile } from "@/lib/types";

const { source } = rents as RentsFile;

export const metadata: Metadata = {
  title: "What a One-Bed Costs in London",
  description: `Median monthly rent for a one-bedroom home in each of London's 33 boroughs, ${source.period}, from official ONS figures.`,
  openGraph: {
    title: "What a One-Bed Costs in London",
    description: "Every London borough's median one-bed rent, mapped, ranked and compared.",
    type: "article",
  },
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
