"use client";

import { useCallback, useLayoutEffect, useRef, useState } from "react";

export interface TipContent {
  title: string;
  lines: string[];
}

interface TipState extends TipContent {
  /** Pointer position inside the host. */
  x: number;
  y: number;
  hostWidth: number;
}

/**
 * A tooltip kept inside its chart. Call `show` from a pointer or focus event on
 * any element inside the host; the tooltip never leaves the host's edges.
 */
export function useTooltip() {
  const hostRef = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<TipState | null>(null);

  const show = useCallback((e: React.PointerEvent | React.FocusEvent, content: TipContent) => {
    const host = hostRef.current;
    if (!host) return;
    const hb = host.getBoundingClientRect();
    let x: number, y: number;
    if ("clientX" in e) {
      x = e.clientX - hb.left;
      y = e.clientY - hb.top;
    } else {
      const tb = (e.target as Element).getBoundingClientRect();
      x = tb.left - hb.left + tb.width / 2;
      y = tb.top - hb.top;
    }
    setTip({ ...content, x, y, hostWidth: hb.width });
  }, []);
  const hide = useCallback(() => setTip(null), []);

  const node = tip ? <Tip {...tip} /> : null;
  return { hostRef, show, hide, node };
}

function Tip({ title, lines, x, y, hostWidth }: TipState) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const w = el.offsetWidth, h = el.offsetHeight;
    let left = x + 14;
    if (left + w > hostWidth) left = Math.max(0, x - w - 14);
    let top = y - h - 10;
    if (top < 0) top = y + 14;
    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
  }, [x, y, hostWidth, title, lines]);
  return (
    <div className="tip" ref={ref} aria-hidden="true">
      <strong>{title}</strong>
      {lines.map((l) => <span key={l}>{l}</span>)}
    </div>
  );
}
