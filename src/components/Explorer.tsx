"use client";

import type { MapShapes } from "@/lib/geo";
import type { Borough } from "@/lib/types";
import type { SizeData } from "@/lib/stats";
import { count, money, pct, vsLondon } from "@/lib/format";
import { BoroughMap } from "./BoroughMap";
import { HBars } from "./HBars";

interface Props {
  size: SizeData;
  map: MapShapes;
  picked: string | null;
  onPick: (name: string | null) => void;
  /** Every borough's name, so the lookup lists boroughs this size has no figure for. */
  allBoroughs: string[];
}

const middleHalf = (b: Borough) =>
  b.lq != null && b.uq != null ? `Middle half ${money(b.lq)} to ${money(b.uq)}` : "Middle half not published";

/** The borough lookup, map and ranking for one home size, sharing one picked borough. */
export function Explorer({ size, map, picked, onPick, allBoroughs }: Props) {
  const { boroughs, summary, noun, missing, smallSample } = size;
  const small = new Set(smallSample);
  const mark = (name: string) => (small.has(name) ? `${name} *` : name);

  return (
    <>
      <div className="explore" id="explore">
        <section className="card" aria-labelledby="lookup-heading">
          <h2 id="lookup-heading">Look up a borough</h2>
          <div className="select-wrap">
            <select className="select" aria-label="Borough" value={picked ?? ""} onChange={(e) => onPick(e.target.value || null)}>
              <option value="">Priciest borough</option>
              {[...allBoroughs].sort((a, b) => a.localeCompare(b)).map((name) => (
                <option key={name} value={name}>{name}</option>
              ))}
            </select>
          </div>
          <BoroughCard name={picked ?? boroughs[0].name} size={size} />
        </section>
        <section aria-labelledby="map-heading">
          <h2 id="map-heading">Median rent for {noun} by borough</h2>
          <p className="sub">The stronger the colour, the higher the rent. Tap a borough to look it up.</p>
          <BoroughMap map={map} boroughs={boroughs} noun={noun} smallSample={smallSample} picked={picked} onPick={onPick} />
        </section>
      </div>

      <h2 id="ranking-heading">Every borough, ranked</h2>
      <p className="sub">Median monthly rent for {noun}. The dashed line marks the London median. Tap a row to look it up.</p>
      <HBars
        ariaLabel={`Boroughs ranked by median monthly rent for ${noun}`}
        picked={picked}
        onPick={(k) => { onPick(k); document.getElementById("explore")?.scrollIntoView({ behavior: "smooth", block: "start" }); }}
        reference={{ value: summary.londonMedian, label: `London ${money(summary.londonMedian)}` }}
        rows={boroughs.map((b) => ({
          key: b.name,
          label: mark(b.name),
          value: b.median,
          tip: {
            title: b.name,
            lines: [`Median ${money(b.median)} a month`, vsLondon(b.vsLondonPct), middleHalf(b), `${count(b.count)} rents recorded`],
          },
        }))}
      />
      <SampleNotes smallSample={smallSample} missing={missing} boroughs={boroughs} />
    </>
  );
}

/** Says which figures rest on few rents, and which boroughs ONS gave no figure for. */
export function SampleNotes({ smallSample, missing, boroughs }: { smallSample: string[]; missing: string[]; boroughs: Borough[] }) {
  const counts = new Map(boroughs.map((b) => [b.name, b.count]));
  return (
    <>
      {smallSample.length > 0 && smallSample.length <= 5 && (
        <p className="caveat">
          * Fewer than 100 recorded rents, so read loosely:{" "}
          {smallSample.map((n) => `${n} (${count(counts.get(n) ?? 0)})`).join(", ")}.
        </p>
      )}
      {smallSample.length > 5 && (
        <p className="caveat">
          * {smallSample.length} of {boroughs.length} boroughs rest on fewer than 100 recorded rents, so read these
          figures loosely. Each borough&apos;s count is in the table below.
        </p>
      )}
      {missing.length > 0 && (
        <p className="caveat">No figure published, as too few rents were recorded: {missing.join(", ")}.</p>
      )}
    </>
  );
}

function BoroughCard({ name, size }: { name: string; size: SizeData }) {
  const b = size.boroughs.find((x) => x.name === name);
  if (!b) {
    return (
      <div aria-live="polite">
        <p className="pick-name">{name}</p>
        <p className="pick-n">No figure</p>
        <p className="pick-sub">ONS recorded too few rents for {size.noun} here to publish a figure. Try another home size.</p>
      </div>
    );
  }
  const withRange = size.boroughs.filter((x) => x.lq != null && x.uq != null);
  const lo = Math.min(...withRange.map((x) => x.lq!));
  const hi = Math.max(...withRange.map((x) => x.uq!));
  const pos = (v: number) => ((v - lo) / (hi - lo)) * 100;
  const isSmall = b.count < 100;
  return (
    <div aria-live="polite">
      <p className="pick-name">{b.name}</p>
      <p className="pick-n">{money(b.median)}</p>
      <p className="pick-sub">median monthly rent for {size.noun}</p>
      <dl className="dl">
        <dt>Rank, priciest first</dt><dd>{b.rank} of {size.boroughs.length}</dd>
        <dt>vs London median</dt><dd>{pct(b.vsLondonPct)}</dd>
        <dt>Lower quartile</dt><dd>{b.lq != null ? money(b.lq) : "—"}</dd>
        <dt>Upper quartile</dt><dd>{b.uq != null ? money(b.uq) : "—"}</dd>
        <dt>Mean</dt><dd>{money(b.mean)}</dd>
        <dt>Rents recorded</dt><dd>{count(b.count)}{isSmall ? " *" : ""}</dd>
      </dl>
      {b.lq != null && b.uq != null && withRange.length > 1 && (
        <>
          <div
            className="range"
            role="img"
            aria-label={`Middle half of ${b.name} rents for ${size.noun}, ${money(b.lq)} to ${money(b.uq)}, median ${money(b.median)}, on a scale of every borough's range.`}
          >
            <i style={{ left: `${pos(b.lq)}%`, width: `${pos(b.uq) - pos(b.lq)}%` }} />
            <b style={{ left: `${pos(b.median)}%` }} />
          </div>
          <div className="range-cap"><span>{money(lo)}</span><span>middle half of rents, across all boroughs</span><span>{money(hi)}</span></div>
        </>
      )}
      {isSmall && <p className="caveat">* Fewer than 100 rents recorded, so read this figure loosely.</p>}
    </div>
  );
}
