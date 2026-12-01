import type { Metadata } from "next";
import rents from "@/data/rents.json";
import type { RentsFile } from "@/lib/types";
import { joinNames, prepare, ratioWords, roundTo } from "@/lib/stats";
import { boroughShapes } from "@/lib/geo";
import { VisualShort, type ShortData } from "@/components/VisualShort";

export const metadata: Metadata = {
  title: "Watch: What a One-Bed Costs in London",
  description: "A short animated tour of median one-bed rents across London's boroughs.",
};

const { boroughs, summary: s, source } = prepare(rents as RentsFile);
const median = (name: string) => boroughs.find((b) => b.name === name)?.median ?? 0;

// Everything the player needs, worked out at build time. Captions round figures
// the way a person would say them; the charts show the exact values.
const data: ShortData = {
  period: source.period,
  londonMedian: s.londonMedian,
  londonCount: s.londonCount,
  topNames: joinNames(s.top.names),
  topMedian: s.top.median,
  bottomNames: joinNames(s.bottom.names),
  bottomMedian: s.bottom.median,
  ratio: s.ratio,
  spread: s.spread,
  aboveLondon: s.aboveLondon,
  boroughCount: s.boroughCount,
  cityCount: boroughs.find((b) => b.name === "City of London")?.count ?? 0,
  said: {
    london: roundTo(s.londonMedian),
    kc: roundTo(median("Kensington and Chelsea")),
    westminster: roundTo(median("Westminster")),
    bottom: roundTo(s.bottom.median),
    spread: roundTo(s.spread),
    gapYear: roundTo(s.spread * 12, 100),
    ratioWords: ratioWords(s.top.median / s.bottom.median),
  },
  boroughs: boroughs.map((b) => ({ name: b.name, median: b.median, count: b.count, vsLondonPct: b.vsLondonPct })),
  map: boroughShapes(),
};

export default function Watch() {
  return (
    <main>
      <div className="wrap">
        <h1 className="sr-only">What a one-bed costs in London, a short animated tour</h1>
        <VisualShort data={data} />
        <p className="sub watch-note">
          Figures in the captions are rounded; the charts show exact values. Source: {source.publisher}, {source.period}.
        </p>
      </div>
    </main>
  );
}
