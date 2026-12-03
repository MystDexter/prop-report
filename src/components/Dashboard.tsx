"use client";

import { useCallback, useState, useSyncExternalStore } from "react";
import type { MapShapes } from "@/lib/geo";
import { AFFORDABLE_SHARE, DEFAULT_SIZE, joinNames, type SizeData, type SizeSlug } from "@/lib/stats";
import { count, money, pct, share } from "@/lib/format";
import { Explorer } from "./Explorer";
import { HBars } from "./HBars";
import type { Measure } from "./BoroughMap";

interface Props {
  sizes: SizeData[];
  map: MapShapes;
  period: string;
  /** e.g. "2025 revised"; null when the site was built without earnings data. */
  payEdition: string | null;
}

/*
 * The chosen home size and measure live in the address (?size=two-bed&view=affordability),
 * so a copied link opens the same view. The page is built with the defaults; the browser
 * switches after it loads.
 */
const PARAM_EVENT = "paramchange";
const subscribe = (cb: () => void) => {
  window.addEventListener("popstate", cb);
  window.addEventListener(PARAM_EVENT, cb);
  return () => {
    window.removeEventListener("popstate", cb);
    window.removeEventListener(PARAM_EVENT, cb);
  };
};

function useParam<T extends string>(name: string, fallback: T, allowed: readonly T[]) {
  const raw = useSyncExternalStore(subscribe, () => new URLSearchParams(window.location.search).get(name), () => null);
  const value = allowed.includes(raw as T) ? (raw as T) : fallback;
  const set = useCallback(
    (next: T) => {
      const url = new URL(window.location.href);
      if (next === fallback) url.searchParams.delete(name);
      else url.searchParams.set(name, next);
      window.history.replaceState(null, "", url);
      window.dispatchEvent(new Event(PARAM_EVENT));
    },
    [name, fallback],
  );
  return [value, set] as const;
}

const VIEWS = ["price", "affordability"] as const;

export function Dashboard({ sizes, map, period, payEdition }: Props) {
  const [slug, setSize] = useParam<SizeSlug>("size", DEFAULT_SIZE, sizes.map((s) => s.slug));
  const [view, setView] = useParam("view", "price", payEdition ? VIEWS : (["price"] as const));
  const [picked, setPicked] = useState<string | null>(null);
  const size = sizes.find((x) => x.slug === slug)!;
  const s = size.summary;
  const a = size.afford;
  const measure: Measure = view === "affordability" && a ? "share" : "rent";
  const allBoroughs = [...size.boroughs.map((b) => b.name), ...size.missing];

  return (
    <>
      <p className="kicker">London private rents · {period}</p>
      <h1>What {size.noun} costs in London</h1>
      <p className="lede">
        See how the cost of {size.noun} varies across London&apos;s {allBoroughs.length} boroughs: mapped, ranked and
        compared using official ONS rent figures.
      </p>

      <div className="controls">
        <div className="sizes" role="radiogroup" aria-label="Home size">
          <span className="sizes-label" aria-hidden="true">Home size</span>
          {sizes.map((x) => (
            <button key={x.slug} type="button" role="radio" aria-checked={x.slug === size.slug} onClick={() => setSize(x.slug)}>
              {x.tab}
            </button>
          ))}
        </div>
        {payEdition && (
          <div className="sizes" role="radiogroup" aria-label="Show">
            <span className="sizes-label" aria-hidden="true">Show</span>
            <button type="button" role="radio" aria-checked={measure === "rent"} onClick={() => setView("price")}>Rent</button>
            <button type="button" role="radio" aria-checked={measure === "share"} onClick={() => setView("affordability")}>Share of pay</button>
          </div>
        )}
      </div>

      {measure === "share" && a ? (
        <div className="tiles" aria-live="polite">
          <div className="tile">
            <p className="tile-label">London: rent as share of pay</p>
            <p className="tile-value">{share(a.londonShare)}</p>
            <p className="tile-note">{money(s.londonMedian)} rent against {money(a.londonPay)} full-time pay a month</p>
          </div>
          <div className="tile">
            <p className="tile-label">Least affordable</p>
            <p className="tile-value">{share(a.ranked[0].share!)}</p>
            <p className="tile-note">{a.ranked[0].name}</p>
          </div>
          <div className="tile">
            <p className="tile-label">Most affordable</p>
            <p className="tile-value">{share(a.ranked.at(-1)!.share!)}</p>
            <p className="tile-note">{a.ranked.at(-1)!.name}</p>
          </div>
          <div className="tile">
            <p className="tile-label">Under {AFFORDABLE_SHARE}% of pay</p>
            <p className="tile-value">{a.under} of {a.ranked.length}</p>
            <p className="tile-note">boroughs, a common affordability benchmark</p>
          </div>
        </div>
      ) : (
        <div className="tiles" aria-live="polite">
          <div className="tile">
            <p className="tile-label">London median</p>
            <p className="tile-value">{money(s.londonMedian)}</p>
            <p className="tile-note">per month, from {count(s.londonCount)} recorded rents</p>
          </div>
          <div className="tile">
            <p className="tile-label">Most expensive borough</p>
            <p className="tile-value">{money(s.top.median)}</p>
            <p className="tile-note">{joinNames(s.top.names)}</p>
          </div>
          <div className="tile">
            <p className="tile-label">Cheapest borough</p>
            <p className="tile-value">{money(s.bottom.median)}</p>
            <p className="tile-note">{joinNames(s.bottom.names)}</p>
          </div>
          <div className="tile">
            <p className="tile-label">Priciest vs cheapest</p>
            <p className="tile-value">{s.ratio.toFixed(1)}×</p>
            <p className="tile-note">a gap of {money(s.spread)} a month</p>
          </div>
        </div>
      )}

      <Explorer size={size} map={map} measure={measure} picked={picked} onPick={setPicked} allBoroughs={allBoroughs} />

      {measure === "share" && a && (
        <p className="caveat">
          Share of pay compares the median rent with the median gross pay of full-time employees living in each borough
          (ONS Annual Survey of Hours and Earnings, {payEdition}, pay in April 2025). It assumes one full-time earner;
          take-home pay is lower, so the real share is higher.
        </p>
      )}

      <h2 id="beds-heading">London median rent by home size</h2>
      <p className="sub">London-wide monthly rents for every home size. Tap one to switch the whole page to it.</p>
      <HBars
        ariaLabel={measure === "share" ? "London median rent as a share of full-time pay, by home size" : "London median monthly rent by home size"}
        picked={size.slug}
        onPick={(k) => {
          setSize(k as SizeSlug);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        reference={measure === "share" ? { value: AFFORDABLE_SHARE, label: `${AFFORDABLE_SHARE}% of pay` } : undefined}
        rows={sizes.map((x) => {
          const v = measure === "share" && x.afford ? x.afford.londonShare : x.summary.londonMedian;
          return {
            key: x.slug,
            label: x.tab,
            value: v,
            valueText: measure === "share" ? share(v) : money(v),
            muted: x.slug !== size.slug,
            tip: {
              title: x.category,
              lines: [
                `London median ${money(x.summary.londonMedian)} a month`,
                ...(x.afford ? [`${share(x.afford.londonShare, 1)} of London full-time pay`] : []),
                `${count(x.summary.londonCount)} rents recorded`,
              ],
            },
          };
        })}
      />

      <h2 id="table-heading">The full numbers</h2>
      <p className="sub">
        Rent for {size.noun} in each borough. The lower and upper quartiles bound the middle half of recorded rents.
        {a && " Pay is the median gross monthly pay of full-time employees living in the borough."}
      </p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">Rank</th>
              <th scope="col">Borough</th>
              <th scope="col">Median</th>
              <th scope="col">vs London</th>
              <th scope="col">Lower quartile</th>
              <th scope="col">Upper quartile</th>
              <th scope="col">Mean</th>
              <th scope="col">Rents recorded</th>
              {a && <th scope="col">Pay</th>}
              {a && <th scope="col">Share of pay</th>}
            </tr>
          </thead>
          <tbody>
            {size.boroughs.map((b) => (
              <tr key={b.name}>
                <td>{b.rank}</td>
                <th scope="row" className="row-head">{b.name}{size.smallSample.includes(b.name) ? " *" : ""}</th>
                <td>{money(b.median)}</td>
                <td>{pct(b.vsLondonPct)}</td>
                <td>{b.lq != null ? money(b.lq) : "—"}</td>
                <td>{b.uq != null ? money(b.uq) : "—"}</td>
                <td>{money(b.mean)}</td>
                <td>{count(b.count)}</td>
                {a && <td>{b.payMonthly != null ? money(b.payMonthly) : "—"}</td>}
                {a && <td>{b.share != null ? share(b.share, 1) : "—"}</td>}
              </tr>
            ))}
            {size.missing.map((name) => (
              <tr key={name} className="no-figure">
                <td>—</td>
                <th scope="row" className="row-head">{name}</th>
                <td colSpan={a ? 8 : 6}>No figure published (too few rents)</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
