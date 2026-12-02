"use client";

import type { MapShapes } from "@/lib/geo";
import type { Borough } from "@/lib/types";
import { count, money, vsLondon } from "@/lib/format";
import { useTooltip } from "./Tooltip";

interface Props {
  map: MapShapes;
  boroughs: Borough[];
  /** The home size in words, e.g. "a one-bed". */
  noun: string;
  smallSample: string[];
  picked: string | null;
  onPick: (name: string) => void;
}

/** London boroughs shaded by median rent for one home size. */
export function BoroughMap({ map, boroughs, noun, smallSample, picked, onPick }: Props) {
  const small = new Set(smallSample);
  const { hostRef, show, hide, node } = useTooltip();
  const byName = new Map(boroughs.map((b) => [b.name, b]));
  const meds = boroughs.map((b) => b.median);
  const lo = Math.min(...meds), hi = Math.max(...meds);
  const opacity = (v: number) => 0.12 + ((v - lo) / (hi - lo || 1)) * 0.88;
  // Draw the picked borough last so its outline sits on top.
  const shapes = [...map.shapes].sort((a, b) => Number(a.name === picked) - Number(b.name === picked));

  return (
    <div className="chart map" ref={hostRef}>
      <svg
        viewBox={`0 0 ${map.width} ${map.height}`}
        role="img"
        aria-label={`Map of London boroughs shaded by median monthly rent for ${noun}, from ${money(lo)} to ${money(hi)}.`}
      >
        {shapes.map((s) => {
          const b = byName.get(s.name);
          const tip = b
            ? {
                title: b.name,
                lines: [
                  `Median ${money(b.median)} a month`,
                  vsLondon(b.vsLondonPct),
                  `${count(b.count)} rents recorded${small.has(b.name) ? ", so read loosely" : ""}`,
                ],
              }
            : { title: s.name, lines: ["No figure: too few rents recorded"] };
          return (
            <path
              key={s.name}
              d={s.d}
              className={s.name === picked ? "is-picked" : undefined}
              style={{ fill: b ? "var(--accent)" : "var(--mark-muted)", fillOpacity: b ? opacity(b.median) : 0.3 }}
              tabIndex={0}
              aria-label={b ? `${b.name}, ${money(b.median)}` : `${s.name}, no figure`}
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
        <span>{money(lo)}</span><i /><span>{money(hi)}</span>
      </div>
      {node}
    </div>
  );
}
