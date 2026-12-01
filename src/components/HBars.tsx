"use client";

import { money } from "@/lib/format";
import { useTooltip, type TipContent } from "./Tooltip";

export interface BarRow {
  key: string;
  label: string;
  value: number;
  /** Shown at the end of the bar. Defaults to the value in £. */
  valueText?: string;
  muted?: boolean;
  tip: TipContent;
}

interface Props {
  rows: BarRow[];
  /** Dashed reference line, e.g. the London median. */
  reference?: { value: number; label: string };
  picked?: string | null;
  onPick?: (key: string) => void;
  ariaLabel: string;
  max?: number;
}

/** Horizontal bars from zero, as HTML so labels never get clipped. */
export function HBars({ rows, reference, picked, onPick, ariaLabel, max }: Props) {
  const { hostRef, show, hide, node } = useTooltip();
  const top = max ?? Math.max(...rows.map((r) => r.value), reference?.value ?? 0);
  const pct = (v: number) => `${(v / top) * 100}%`;
  const hasPick = !!picked && rows.some((r) => r.key === picked);

  return (
    <div className="chart" ref={hostRef}>
      <div className={`bars${hasPick ? " has-pick" : ""}`} role="list" aria-label={ariaLabel}>
        {reference && (
          <>
            <span />
            <div className="ref-label" aria-hidden="true"><span style={{ left: pct(reference.value) }}>{reference.label}</span></div>
            <span />
          </>
        )}
        {rows.map((r) => (
          <div
            key={r.key}
            className={`row${r.key === picked ? " is-picked" : ""}`}
            role="listitem"
            onPointerMove={(e) => show(e, r.tip)}
            onPointerLeave={hide}
            onClick={onPick ? () => onPick(r.key) : undefined}
          >
            {onPick ? (
              <button
                type="button"
                className="label"
                style={{ all: "unset", textAlign: "right", whiteSpace: "nowrap", cursor: "pointer" }}
                onFocus={(e) => show(e, r.tip)}
                onBlur={hide}
                aria-pressed={r.key === picked}
              >
                {r.label}
              </button>
            ) : (
              <span className="label">{r.label}</span>
            )}
            <div className="track">
              <div className={`bar${r.muted ? " is-muted" : ""}`} style={{ width: pct(r.value) }} />
              {reference && <i className="ref" style={{ left: pct(reference.value) }} />}
            </div>
            <span className="val">{r.valueText ?? money(r.value)}</span>
          </div>
        ))}
      </div>
      {node}
    </div>
  );
}
