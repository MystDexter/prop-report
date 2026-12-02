"use client";

import { useCallback, useState, useSyncExternalStore } from "react";
import type { MapShapes } from "@/lib/geo";
import { DEFAULT_SIZE, joinNames, type SizeData, type SizeSlug } from "@/lib/stats";
import { count, money, pct } from "@/lib/format";
import { Explorer } from "./Explorer";
import { HBars } from "./HBars";

interface Props {
  sizes: SizeData[];
  map: MapShapes;
  period: string;
}

/*
 * The chosen home size lives in the address (?size=two-bed), so a copied link opens the same
 * view. The page is built with the default size; the browser switches after it loads.
 */
const SIZE_EVENT = "sizechange";
const subscribe = (cb: () => void) => {
  window.addEventListener("popstate", cb);
  window.addEventListener(SIZE_EVENT, cb);
  return () => {
    window.removeEventListener("popstate", cb);
    window.removeEventListener(SIZE_EVENT, cb);
  };
};
const readSize = () => new URLSearchParams(window.location.search).get("size");

function useSize(sizes: SizeData[]) {
  const raw = useSyncExternalStore(subscribe, readSize, () => null);
  const size = sizes.find((s) => s.slug === raw) ?? sizes.find((s) => s.slug === DEFAULT_SIZE)!;
  const setSize = useCallback((slug: SizeSlug) => {
    const url = new URL(window.location.href);
    if (slug === DEFAULT_SIZE) url.searchParams.delete("size");
    else url.searchParams.set("size", slug);
    window.history.replaceState(null, "", url);
    window.dispatchEvent(new Event(SIZE_EVENT));
  }, []);
  return [size, setSize] as const;
}

export function Dashboard({ sizes, map, period }: Props) {
  const [size, setSize] = useSize(sizes);
  const [picked, setPicked] = useState<string | null>(null);
  const s = size.summary;
  const allBoroughs = [...size.boroughs.map((b) => b.name), ...size.missing];

  return (
    <>
      <p className="kicker">London private rents · {period}</p>
      <h1>What {size.noun} costs in London</h1>
      <p className="lede">
        See how the cost of {size.noun} varies across London&apos;s {allBoroughs.length} boroughs: mapped, ranked and
        compared using official ONS rent figures.
      </p>

      <div className="sizes" role="radiogroup" aria-label="Home size">
        <span className="sizes-label" aria-hidden="true">Home size</span>
        {sizes.map((x) => (
          <button
            key={x.slug}
            type="button"
            role="radio"
            aria-checked={x.slug === size.slug}
            onClick={() => setSize(x.slug)}
          >
            {x.tab}
          </button>
        ))}
      </div>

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

      <Explorer size={size} map={map} picked={picked} onPick={setPicked} allBoroughs={allBoroughs} />

      <h2 id="beds-heading">London median rent by home size</h2>
      <p className="sub">London-wide monthly rents for every home size. Tap one to switch the whole page to it.</p>
      <HBars
        ariaLabel="London median monthly rent by home size"
        picked={size.slug}
        onPick={(slug) => {
          setSize(slug as SizeSlug);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        rows={sizes.map((x) => ({
          key: x.slug,
          label: x.tab,
          value: x.summary.londonMedian,
          muted: x.slug !== size.slug,
          tip: {
            title: x.category,
            lines: [`London median ${money(x.summary.londonMedian)} a month`, `${count(x.summary.londonCount)} rents recorded`],
          },
        }))}
      />

      <h2 id="table-heading">The full numbers</h2>
      <p className="sub">
        Rent for {size.noun} in each borough. The lower and upper quartiles bound the middle half of recorded rents.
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
              </tr>
            ))}
            {size.missing.map((name) => (
              <tr key={name} className="no-figure">
                <td>—</td>
                <th scope="row" className="row-head">{name}</th>
                <td colSpan={6}>No figure published (too few rents)</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
