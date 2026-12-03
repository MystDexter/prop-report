"use client";

import type { MapShapes } from "@/lib/geo";
import type { Borough } from "@/lib/types";
import { count, money, share, vsLondon } from "@/lib/format";
import { useTooltip, type TipContent } from "./Tooltip";

export type Measure = "rent" | "share";

interface Props {
  map: MapShapes;
  boroughs: Borough[];
  /** What the shading shows: the median rent, or rent as a share of local pay. */
  measure: Measure;
  /** The home size in words, e.g. "a one-bed". */
  noun: string;
  smallSample: string[];
  picked: string | null;
  onPick: (name: string) => void;
}

/** London boroughs shaded by median rent, or by rent as a share of residents' pay. */
export function BoroughMap({ map, boroughs, measure, noun, smallSample, picked, onPick }: Props) {
  const small = new Set(smallSample);
  const { hostRef, show, hide, node } = useTooltip();
  const byName = new Map(boroughs.map((b) => [b.name, b]));
  const valueOf = (b: Borough) => (measure === "share" ? b.share : b.median);
  const fmt = (v: number) => (measure === "share" ? share(v) : money(v));
  const values = boroughs.map(valueOf).filter((v): v is number => v != null);
  const lo = Math.min(...values), hi = Math.max(...values);
  const opacity = (v: number) => 0.12 + ((v - lo) / (hi - lo || 1)) * 0.88;
  // Draw the picked borough last so its outline sits on top.
  const shapes = [...map.shapes].sort((a, b) => Number(a.name === picked) - Number(b.name === picked));

  const tipFor = (name: string, b: Borough | undefined): TipContent => {
    if (!b) return { title: name, lines: ["No rent figure: too few rents recorded"] };
    const sample = `${count(b.count)} rents recorded${small.has(b.name) ? ", so read loosely" : ""}`;
    if (measure === "share") {
      if (b.share == null) return { title: b.name, lines: [`Median rent ${money(b.median)} a month`, "No pay figure published by ONS"] };
      return {
        title: b.name,
        lines: [`Rent takes ${share(b.share, 1)} of local pay`, `Median rent ${money(b.median)} a month`, `Full-time pay ${money(b.payMonthly!)} a month`, sample],
      };
    }
    return { title: b.name, lines: [`Median ${money(b.median)} a month`, vsLondon(b.vsLondonPct), sample] };
  };

  return (
    <div className="chart map" ref={hostRef}>
      <svg
        viewBox={`0 0 ${map.width} ${map.height}`}
        role="img"
        aria-label={
          measure === "share"
            ? `Map of London boroughs shaded by the share of residents' full-time pay that the median rent for ${noun} takes, from ${fmt(lo)} to ${fmt(hi)}.`
            : `Map of London boroughs shaded by median monthly rent for ${noun}, from ${fmt(lo)} to ${fmt(hi)}.`
        }
      >
        {shapes.map((s) => {
          const b = byName.get(s.name);
          const v = b ? valueOf(b) : null;
          const tip = tipFor(s.name, b);
          return (
            <path
              key={s.name}
              d={s.d}
              className={s.name === picked ? "is-picked" : undefined}
              style={{ fill: v != null ? "var(--accent)" : "var(--mark-muted)", fillOpacity: v != null ? opacity(v) : 0.3 }}
              tabIndex={0}
              aria-label={v != null ? `${s.name}, ${fmt(v)}` : `${s.name}, no figure`}
              onPointerMove={(e) => show(e, tip)}
              onPointerLeave={hide}
              onFocus={(e) => show(e, tip)}
              onBlur={hide}
              onClick={() => onPick(s.name)}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick(s.name); } }}
            />
          );
        })}
      </svg>
      <div className="legend" aria-hidden="true">
        <span>{fmt(lo)}</span><i /><span>{fmt(hi)}</span>
      </div>
      {node}
    </div>
  );
}
