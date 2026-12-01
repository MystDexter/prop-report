import type { Metadata } from "next";
import { boroughShapes } from "@/lib/geo";
import { buildShortData, type NarrationFile } from "@/lib/short";
import narration from "@/data/narration.json";
import { VisualShort } from "@/components/VisualShort";

export const metadata: Metadata = {
  title: "Watch: What a One-Bed Costs in London",
  description: "A short animated tour of median one-bed rents across London's boroughs.",
};

const data = { ...buildShortData(), map: boroughShapes() };

export default function Watch() {
  return (
    <main>
      <div className="wrap">
        <h1 className="sr-only">What a one-bed costs in London, a short animated tour</h1>
        <VisualShort data={data} narration={narration as NarrationFile} />
        <p className="sub watch-note">
          Figures in the captions are rounded; the charts show exact values. Source: Office for National Statistics, {data.period}.
        </p>
      </div>
    </main>
  );
}
