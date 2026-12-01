"use client";

import { useState } from "react";
import type { MapShapes } from "@/lib/geo";
import type { Borough } from "@/lib/types";
import { count, money, pct, vsLondon } from "@/lib/format";
import { BoroughMap } from "./BoroughMap";
import { HBars } from "./HBars";

interface Props {
  boroughs: Borough[];
  map: MapShapes;
  londonMedian: number;
}

/** The borough lookup, map and ranking, which share one picked borough. */
export function Explorer({ boroughs, map, londonMedian }: Props) {
  const [picked, setPicked] = useState<string | null>(null);
  const card = boroughs.find((b) => b.name === picked) ?? boroughs[0];
  const city = boroughs.find((b) => b.name === "City of London");

  return (
    <>
      <div className="explore" id="explore">
        <section className="card" aria-labelledby="lookup-heading">
          <h2 id="lookup-heading">Look up a borough</h2>
          <select
            className="select"
            aria-label="Borough"
            value={picked ?? ""}
            onChange={(e) => setPicked(e.target.value || null)}
          >
            <option value="">Priciest borough</option>
            {[...boroughs].sort((a, b) => a.name.localeCompare(b.name)).map((b) => (
              <option key={b.name} value={b.name}>{b.name}</option>
            ))}
          </select>
          <BoroughCard borough={card} all={boroughs} />
        </section>
        <section aria-labelledby="map-heading">
          <h2 id="map-heading">Median one-bed rent by borough</h2>
          <p className="sub">The stronger the colour, the higher the rent. Tap a borough to look it up.</p>
          <BoroughMap map={map} boroughs={boroughs} picked={picked} onPick={setPicked} />
        </section>
      </div>

      <h2 id="ranking-heading">Every borough, ranked</h2>
      <p className="sub">Median monthly rent for a one-bedroom home. The dashed line marks the London median. Tap a row to look it up.</p>
      <HBars
        ariaLabel="Boroughs ranked by median one-bedroom rent"
        picked={picked}
        onPick={(k) => { setPicked(k); document.getElementById("explore")?.scrollIntoView({ behavior: "smooth", block: "start" }); }}
        reference={{ value: londonMedian, label: `London ${money(londonMedian)}` }}
        rows={boroughs.map((b) => ({
          key: b.name,
          label: b.name,
          value: b.median,
          tip: {
            title: b.name,
            lines: [`Median ${money(b.median)} a month`, vsLondon(b.vsLondonPct), `Middle half ${money(b.lq)} to ${money(b.uq)}`, `${count(b.count)} rents recorded`],
          },
        }))}
      />
      {city && (
        <p className="caveat">The City of London figure rests on only {count(city.count)} recorded rents, so read it loosely.</p>
      )}
    </>
  );
}

function BoroughCard({ borough: b, all }: { borough: Borough; all: Borough[] }) {
  const lo = Math.min(...all.map((x) => x.lq));
  const hi = Math.max(...all.map((x) => x.uq));
  const pos = (v: number) => ((v - lo) / (hi - lo)) * 100;
  return (
    <div aria-live="polite">
      <p className="pick-name">{b.name}</p>
      <p className="pick-n">{money(b.median)}</p>
      <p className="pick-sub">median monthly rent for a one-bed</p>
      <dl className="dl">
        <dt>Rank, priciest first</dt><dd>{b.rank} of {all.length}</dd>
        <dt>vs London median</dt><dd>{pct(b.vsLondonPct)}</dd>
        <dt>Lower quartile</dt><dd>{money(b.lq)}</dd>
        <dt>Upper quartile</dt><dd>{money(b.uq)}</dd>
        <dt>Mean</dt><dd>{money(b.mean)}</dd>
        <dt>Rents recorded</dt><dd>{count(b.count)}</dd>
      </dl>
      <div
        className="range"
        role="img"
        aria-label={`Middle half of ${b.name} one-bed rents, ${money(b.lq)} to ${money(b.uq)}, median ${money(b.median)}, on a scale of every borough's range.`}
      >
        <i style={{ left: `${pos(b.lq)}%`, width: `${pos(b.uq) - pos(b.lq)}%` }} />
        <b style={{ left: `${pos(b.median)}%` }} />
      </div>
      <div className="range-cap"><span>{money(lo)}</span><span>middle half of rents, across all boroughs</span><span>{money(hi)}</span></div>
    </div>
  );
}
