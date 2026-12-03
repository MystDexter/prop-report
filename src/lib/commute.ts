import type { CommuteFile } from "./types";
import type { SizeData } from "./stats";

export type Hub = CommuteFile["hubs"][number];

/** A commute "within" this many minutes counts as short in the headline cards. */
export const SHORT_COMMUTE = 30;
export const LONG_COMMUTE = 45;

export interface CommutePoint {
  name: string;
  minutes: number;
  median: number;
  /** No other borough is both cheaper and quicker to the hub. */
  goodValue: boolean;
}

export interface CommuteView {
  hub: Hub;
  allHubs: Hub[];
  /** Minutes to the hub for every borough, rent figure or not. */
  minutes: Map<string, number>;
  /** Minutes to every hub, by borough. */
  all: Map<string, Record<string, number>>;
  /** Every borough, quickest first. */
  ranked: { name: string; minutes: number }[];
  /** Boroughs with a rent figure for this home size. */
  points: CommutePoint[];
  /** Good-value boroughs, quickest first. */
  frontier: CommutePoint[];
  /** Cheapest borough within SHORT_COMMUTE minutes, if any. */
  cheapestShort: CommutePoint | null;
  /** How many boroughs are within LONG_COMMUTE minutes. */
  withinLong: number;
}

export function commuteView(file: CommuteFile, hubId: string, size: SizeData): CommuteView {
  const hub = file.hubs.find((h) => h.id === hubId) ?? file.hubs[0];
  const minutes = new Map(file.boroughs.map((b) => [b.name, b.minutes[hub.id]]));
  const all = new Map(file.boroughs.map((b) => [b.name, b.minutes]));
  const ranked = [...minutes]
    .map(([name, m]) => ({ name, minutes: m }))
    .sort((a, b) => a.minutes - b.minutes || a.name.localeCompare(b.name));

  const base = size.boroughs
    .filter((b) => minutes.has(b.name))
    .map((b) => ({ name: b.name, minutes: minutes.get(b.name)!, median: b.median }));
  const beaten = (p: (typeof base)[number]) =>
    base.some((q) => q !== p && q.minutes <= p.minutes && q.median <= p.median && (q.minutes < p.minutes || q.median < p.median));
  const points = base.map((p) => ({ ...p, goodValue: !beaten(p) }));
  const frontier = points.filter((p) => p.goodValue).sort((a, b) => a.minutes - b.minutes);
  const short = points.filter((p) => p.minutes <= SHORT_COMMUTE).sort((a, b) => a.median - b.median || a.minutes - b.minutes);

  return {
    hub, allHubs: file.hubs, minutes, all, ranked, points, frontier,
    cheapestShort: short[0] ?? null,
    withinLong: ranked.filter((r) => r.minutes <= LONG_COMMUTE).length,
  };
}

export const mins = (m: number) => `${m} min`;
