"use client";

import { useEffect, useState } from "react";
import type { CommutePoint } from "@/lib/commute";
import { money } from "@/lib/format";
import { useTooltip } from "./Tooltip";

interface Props {
  points: CommutePoint[];
  hubName: string;
  noun: string;
  londonMedian: number;
  picked: string | null;
  onPick: (name: string) => void;
}

const H = 400;
const M = { top: 16, right: 16, bottom: 44, left: 64 };
const CHAR = 7.3; // approx width of a 12px monospace character
const LINE = 15;

/** Round a range out to tidy tick steps, leaving a little room beyond the data at each end. */
function ticks(lo: number, hi: number, step: number, pad = 0) {
  const out: number[] = [];
  const end = Math.ceil((hi + step * pad) / step) * step;
  for (let v = Math.max(0, Math.floor((lo - step * pad) / step) * step); v <= end; v += step) out.push(v);
  return out;
}

type Box = { x: number; y: number; w: number; h: number };
const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** Rent against travel time, one dot per borough. Good-value boroughs are solid and labelled. */
export function CommuteScatter({ points, hubName, noun, londonMedian, picked, onPick }: Props) {
  const { hostRef, show, hide, node } = useTooltip();
  // Draw at the chart's real width so text stays readable on a phone instead of shrinking.
  const [W, setW] = useState(640);
  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(300, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, [hostRef]);
  const xs = ticks(0, Math.max(...points.map((p) => p.minutes)), 10);
  const range = Math.max(...points.map((p) => p.median)) - Math.min(...points.map((p) => p.median));
  const yStep = range > 1500 ? 500 : range > 600 ? 250 : 100;
  const ys = ticks(Math.min(...points.map((p) => p.median), londonMedian), Math.max(...points.map((p) => p.median), londonMedian), yStep, 0.2);
  const [x0, x1] = [xs[0], xs.at(-1)!], [y0, y1] = [ys[0], ys.at(-1)!];
  const sx = (v: number) => M.left + ((v - x0) / (x1 - x0)) * (W - M.left - M.right);
  const sy = (v: number) => H - M.bottom - ((v - y0) / (y1 - y0)) * (H - M.top - M.bottom);

  // Label good-value boroughs and the picked one, nudging labels so they don't collide.
  // Labels may sit over faint dots (they have a halo), but not over solid dots or other labels.
  const placed: Box[] = points.filter((p) => p.goodValue || p.name === picked).map((p) => ({ x: sx(p.minutes) - 5, y: sy(p.median) - 5, w: 10, h: 10 }));
  const labels: { name: string; x: number; y: number; anchor: "start" | "end" }[] = [];
  const toLabel = points
    .filter((p) => p.goodValue || p.name === picked)
    .sort((a, b) => Number(b.name === picked) - Number(a.name === picked) || a.minutes - b.minutes);
  for (const p of toLabel) {
    const cx = sx(p.minutes), cy = sy(p.median), w = p.name.length * CHAR;
    const tries: [number, number, "start" | "end"][] = [
      [cx + 8, cy + 4, "start"], [cx + 8, cy - 10, "start"], [cx + 8, cy + 18, "start"],
      [cx - 8, cy + 4, "end"], [cx - 8, cy - 10, "end"], [cx - 8, cy + 18, "end"],
    ];
    for (const [lx, ly, anchor] of tries) {
      const box = { x: anchor === "start" ? lx : lx - w, y: ly - LINE + 3, w, h: LINE };
      if (box.x < M.left || box.x + box.w > W || box.y < 0 || box.y + box.h > H - M.bottom) continue;
      if (placed.some((b) => overlaps(b, box))) continue;
      placed.push(box);
      labels.push({ name: p.name, x: lx, y: ly, anchor });
      break;
    }
  }

  const ordered = [...points].sort((a, b) => Number(a.goodValue) - Number(b.goodValue) || Number(a.name === picked) - Number(b.name === picked));

  return (
    <div className="chart scatter" ref={hostRef}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Scatter chart of median monthly rent for ${noun} against public-transport time to ${hubName}, one dot per borough.`}
      >
        {ys.map((v) => (
          <g key={`y${v}`}>
            <line className="grid" x1={M.left} x2={W - M.right} y1={sy(v)} y2={sy(v)} />
            <text className="tick" x={M.left - 8} y={sy(v) + 4} textAnchor="end">{money(v)}</text>
          </g>
        ))}
        {xs.map((v) => (
          <g key={`x${v}`}>
            <line className="grid" x1={sx(v)} x2={sx(v)} y1={M.top} y2={H - M.bottom} />
            <text className="tick" x={sx(v)} y={H - M.bottom + 18} textAnchor="middle">{v}</text>
          </g>
        ))}
        <text className="axis" x={(M.left + W - M.right) / 2} y={H - 6} textAnchor="middle">Minutes to {hubName}</text>
        <line className="ref" x1={M.left} x2={W - M.right} y1={sy(londonMedian)} y2={sy(londonMedian)} />
        <text className="ref-text" x={W - M.right} y={sy(londonMedian) - 6} textAnchor="end">London {money(londonMedian)}</text>
        {ordered.map((p) => {
          const tip = {
            title: p.name,
            lines: [`${p.minutes} min to ${hubName}`, `Median rent ${money(p.median)} a month`, ...(p.goodValue ? ["Good value: none is cheaper and quicker"] : [])],
          };
          return (
            <circle
              key={p.name}
              cx={sx(p.minutes)}
              cy={sy(p.median)}
              r={p.name === picked ? 7 : 5}
              className={`dot${p.goodValue ? " is-good" : ""}${p.name === picked ? " is-picked" : ""}`}
              tabIndex={0}
              aria-label={`${p.name}: ${p.minutes} minutes, ${money(p.median)} a month${p.goodValue ? ", good value" : ""}`}
              onPointerMove={(e) => show(e, tip)}
              onPointerLeave={hide}
              onFocus={(e) => show(e, tip)}
              onBlur={hide}
              onClick={() => onPick(p.name)}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick(p.name); } }}
            />
          );
        })}
        {labels.map((l) => (
          <text key={l.name} className={`dot-label${l.name === picked ? " is-picked" : ""}`} x={l.x} y={l.y} textAnchor={l.anchor}>{l.name}</text>
        ))}
      </svg>
      <div className="legend" aria-hidden="true">
        <span className="key key-good" /> Good value <span className="key" /> Others
      </div>
      {node}
    </div>
  );
}
