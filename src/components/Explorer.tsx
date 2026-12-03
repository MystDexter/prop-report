"use client";

import type { MapShapes } from "@/lib/geo";
import type { Borough } from "@/lib/types";
import type { SizeData } from "@/lib/stats";
import { AFFORDABLE_SHARE } from "@/lib/stats";
import { count, money, pct, share, vsLondon } from "@/lib/format";
import { BoroughMap, type Measure } from "./BoroughMap";
import { HBars } from "./HBars";
import { CommuteScatter } from "./CommuteScatter";
import type { CommuteView } from "@/lib/commute";

interface Props {
  size: SizeData;
  map: MapShapes;
  measure: Measure;
  picked: string | null;
  onPick: (name: string | null) => void;
  /** Every borough's name, so the lookup lists boroughs this size has no figure for. */
  allBoroughs: string[];
  /** Journey times to the chosen hub; null when the site was built without them. */
  commute: CommuteView | null;
}

const middleHalf = (b: Borough) =>
  b.lq != null && b.uq != null ? `Middle half ${money(b.lq)} to ${money(b.uq)}` : "Middle half not published";

/** The borough lookup, map and ranking for one home size, sharing one picked borough. */
export function Explorer({ size, map, measure, picked, onPick, allBoroughs, commute }: Props) {
  const { boroughs, summary, noun, missing, smallSample, afford } = size;
  const byShare = measure === "share" && afford;
  const byTime = measure === "commute" && commute;
  // With no borough picked, the card shows the top of whichever ranking is on screen.
  const lead = byTime ? commute.ranked[0].name : byShare ? afford.ranked[0].name : boroughs[0].name;
  const jump = (k: string) => { onPick(k); document.getElementById("explore")?.scrollIntoView({ behavior: "smooth", block: "start" }); };
  const small = new Set(smallSample);
  const mark = (name: string) => (small.has(name) ? `${name} *` : name);

  return (
    <>
      <div className="explore" id="explore">
        <section className="card" aria-labelledby="lookup-heading">
          <h2 id="lookup-heading">Look up a borough</h2>
          <div className="select-wrap">
            <select className="select" aria-label="Borough" value={picked ?? ""} onChange={(e) => onPick(e.target.value || null)}>
              <option value="">{byTime ? `Quickest to ${commute.hub.name}` : byShare ? "Least affordable borough" : "Priciest borough"}</option>
              {[...allBoroughs].sort((a, b) => a.localeCompare(b)).map((name) => (
                <option key={name} value={name}>{name}</option>
              ))}
            </select>
          </div>
          <BoroughCard name={picked ?? lead} size={size} measure={measure} commute={commute} />
        </section>
        <section aria-labelledby="map-heading">
          {byTime ? (
            <>
              <h2 id="map-heading">Time to {commute.hub.name} by public transport</h2>
              <p className="sub">The stronger the colour, the longer the journey. Tap a borough to look it up.</p>
            </>
          ) : byShare ? (
            <>
              <h2 id="map-heading">Rent for {noun} as a share of local pay</h2>
              <p className="sub">The stronger the colour, the bigger the share of pay. Tap a borough to look it up.</p>
            </>
          ) : (
            <>
              <h2 id="map-heading">Median rent for {noun} by borough</h2>
              <p className="sub">The stronger the colour, the higher the rent. Tap a borough to look it up.</p>
            </>
          )}
          <BoroughMap map={map} boroughs={boroughs} measure={measure} noun={noun} smallSample={smallSample} picked={picked} onPick={onPick} commute={commute ? { minutes: commute.minutes, hubName: commute.hub.name } : undefined} />
        </section>
      </div>

      {byTime ? (
        <>
          <h2 id="ranking-heading">Rent against travel time to {commute.hub.name}</h2>
          <p className="sub">
            Each dot is a borough: further left is quicker, lower is cheaper. Solid dots are good value, where no other
            borough is both cheaper and quicker. Tap a dot to look it up.
          </p>
          <CommuteScatter points={commute.points} hubName={commute.hub.name} noun={noun} londonMedian={summary.londonMedian} picked={picked} onPick={jump} />
          <p className="caveat">
            Good value for {noun}, quickest first:{" "}
            {commute.frontier.map((p) => `${p.name} (${p.minutes} min, ${money(p.median)})`).join(", ")}.
          </p>
        </>
      ) : byShare ? (
        <>
          <h2 id="ranking-heading">Every borough, least affordable first</h2>
          <p className="sub">
            Median rent for {noun} as a share of the median gross pay of full-time employees living there. The dashed line
            marks {AFFORDABLE_SHARE}% of pay. Tap a row to look it up.
          </p>
          <HBars
            ariaLabel={`Boroughs ranked by rent for ${noun} as a share of residents' full-time pay`}
            picked={picked}
            onPick={jump}
            reference={{ value: AFFORDABLE_SHARE, label: `${AFFORDABLE_SHARE}% of pay` }}
            rows={afford.ranked.map((b) => ({
              key: b.name,
              label: mark(b.name),
              value: b.share!,
              valueText: share(b.share!),
              tip: {
                title: b.name,
                lines: [`Rent takes ${share(b.share!, 1)} of local pay`, `Median rent ${money(b.median)} a month`, `Full-time pay ${money(b.payMonthly!)} a month`],
              },
            }))}
          />
          {afford.noPay.length > 0 && (
            <p className="caveat">No pay figure published by ONS, so not ranked: {afford.noPay.join(", ")}.</p>
          )}
        </>
      ) : (
        <>
          <h2 id="ranking-heading">Every borough, ranked</h2>
          <p className="sub">Median monthly rent for {noun}. The dashed line marks the London median. Tap a row to look it up.</p>
          <HBars
            ariaLabel={`Boroughs ranked by median monthly rent for ${noun}`}
            picked={picked}
            onPick={jump}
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
        </>
      )}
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

function BoroughCard({ name, size, measure, commute }: { name: string; size: SizeData; measure: Measure; commute: CommuteView | null }) {
  const b = size.boroughs.find((x) => x.name === name);
  const byShare = measure === "share";
  const byTime = measure === "commute" && commute ? commute : null;
  const times = byTime?.all.get(name);
  const hubTimes = byTime && times && (
    <dl className="dl hub-times">
      <dt>Rank, quickest first</dt><dd>{byTime.ranked.findIndex((x) => x.name === name) + 1} of {byTime.ranked.length}</dd>
      {b && <><dt>Median rent</dt><dd>{money(b.median)}</dd></>}
      {[...commuteHubs(byTime)].map((h) => (
        <div key={h.id} style={{ display: "contents" }}>
          <dt>To {h.name}</dt>
          <dd>{h.id === byTime.hub.id ? <strong>{times[h.id]} min</strong> : `${times[h.id]} min`}</dd>
        </div>
      ))}
    </dl>
  );
  if (!b) {
    return (
      <div aria-live="polite">
        <p className="pick-name">{name}</p>
        {byTime && times ? (
          <>
            <p className="pick-n">{times[byTime.hub.id]} min</p>
            <p className="pick-sub">to {byTime.hub.name} by public transport. ONS recorded too few rents for {size.noun} here to publish a figure.</p>
            {hubTimes}
          </>
        ) : (
          <>
            <p className="pick-n">No figure</p>
            <p className="pick-sub">ONS recorded too few rents for {size.noun} here to publish a figure. Try another home size.</p>
          </>
        )}
      </div>
    );
  }
  if (byTime && times) {
    const point = byTime.points.find((p) => p.name === name);
    return (
      <div aria-live="polite">
        <p className="pick-name">{b.name}</p>
        <p className="pick-n">{times[byTime.hub.id]} min</p>
        <p className="pick-sub">
          to {byTime.hub.name} by public transport, arriving by 9am on a weekday
          {point?.goodValue ? ". Good value: no borough is both cheaper and quicker." : "."}
        </p>
        {hubTimes}
        <p className="caveat">Times start from the middle of the borough, so they vary across it.</p>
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
      {byShare && b.share != null ? (
        <>
          <p className="pick-n">{share(b.share)}</p>
          <p className="pick-sub">of local full-time pay goes on the median rent for {size.noun}</p>
        </>
      ) : (
        <>
          <p className="pick-n">{money(b.median)}</p>
          <p className="pick-sub">median monthly rent for {size.noun}</p>
        </>
      )}
      <dl className="dl">
        {byShare && b.share != null && size.afford ? (
          <><dt>Rank, least affordable first</dt><dd>{size.afford.ranked.findIndex((x) => x.name === b.name) + 1} of {size.afford.ranked.length}</dd></>
        ) : (
          <><dt>Rank, priciest first</dt><dd>{b.rank} of {size.boroughs.length}</dd></>
        )}
        {byShare && <><dt>Median rent</dt><dd>{money(b.median)}</dd></>}
        <dt>vs London median</dt><dd>{pct(b.vsLondonPct)}</dd>
        <dt>Lower quartile</dt><dd>{b.lq != null ? money(b.lq) : "—"}</dd>
        <dt>Upper quartile</dt><dd>{b.uq != null ? money(b.uq) : "—"}</dd>
        <dt>Mean</dt><dd>{money(b.mean)}</dd>
        <dt>Rents recorded</dt><dd>{count(b.count)}{isSmall ? " *" : ""}</dd>
        {size.afford && (
          <>
            <dt>Local full-time pay</dt><dd>{b.payMonthly != null ? `${money(b.payMonthly)}/mo` : "Not published"}</dd>
            <dt>Rent as share of pay</dt><dd>{b.share != null ? share(b.share, 1) : "—"}</dd>
          </>
        )}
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

/** The hubs, with the chosen one first. */
function commuteHubs(c: CommuteView) {
  return [c.hub, ...c.allHubs.filter((h) => h.id !== c.hub.id)];
}
