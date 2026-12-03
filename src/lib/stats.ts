import type { Borough, EarningsFile, RentRow, RentsFile, Summary } from "./types";

export const ONE_BED = "One Bedroom";

/** Weekly pay to monthly: 52 weeks over 12 months. */
export const weeklyToMonthly = (weekly: number) => (weekly * 52) / 12;

/** The share of pay a rent takes, as a percentage to one decimal place. */
export const shareOf = (rent: number, payMonthly: number) => Math.round((rent / payMonthly) * 1000) / 10;

/** A typical benchmark: rent above 30% of gross pay is commonly treated as unaffordable. */
export const AFFORDABLE_SHARE = 30;

type PayLookup = (name: string) => { monthly: number; cv: number | null } | null;
const noPay: PayLookup = () => null;

export function payLookup(earnings: EarningsFile): PayLookup {
  const byName = new Map(earnings.boroughs.map((b) => [b.name, b]));
  return (name) => {
    const b = byName.get(name);
    return b?.weekly != null ? { monthly: weeklyToMonthly(b.weekly), cv: b.cv } : null;
  };
}

/** Boroughs ranked by median, highest first; ties broken by mean. */
export function rankBoroughs(rows: RentRow[], londonMedian: number, pay: PayLookup = noPay): Borough[] {
  return rows
    .filter((r) => r.median != null)
    .map((r) => ({
      name: r.name,
      count: r.count ?? 0,
      mean: r.mean ?? r.median!,
      lq: r.lowerQuartile,
      median: r.median!,
      uq: r.upperQuartile,
    }))
    .sort((a, b) => b.median - a.median || b.mean - a.mean)
    .map((r, i) => ({
      ...r,
      rank: i + 1,
      vsLondonPct: Math.round((r.median / londonMedian - 1) * 100),
      ...withPay(r.name, r.median, pay),
    }));
}

function withPay(name: string, rent: number, pay: PayLookup) {
  const p = pay(name);
  return { payMonthly: p ? Math.round(p.monthly) : null, payCv: p?.cv ?? null, share: p ? shareOf(rent, p.monthly) : null };
}

export function londonOneBed(file: RentsFile): RentRow {
  const row = file.london.find((r) => r.name === ONE_BED);
  if (!row || row.median == null) throw new Error("London one-bed median missing");
  return row;
}

export function summarise(boroughs: Borough[], londonMedian: number, londonCount: number): Summary {
  if (!boroughs.length) throw new Error("No boroughs");
  const max = Math.max(...boroughs.map((b) => b.median));
  const min = Math.min(...boroughs.map((b) => b.median));
  return {
    londonMedian,
    londonCount,
    top: { names: boroughs.filter((b) => b.median === max).map((b) => b.name), median: max },
    bottom: { names: boroughs.filter((b) => b.median === min).map((b) => b.name), median: min },
    ratio: Math.round((max / min) * 10) / 10,
    spread: max - min,
    aboveLondon: boroughs.filter((b) => b.median > londonMedian).length,
    boroughCount: boroughs.length,
  };
}

/** How each ONS home size is named on the page and in the address bar. */
export const SIZES = [
  { category: "Room", slug: "room", tab: "Room", noun: "a room" },
  { category: "Studio", slug: "studio", tab: "Studio", noun: "a studio" },
  { category: ONE_BED, slug: "one-bed", tab: "1 bed", noun: "a one-bed" },
  { category: "Two Bedrooms", slug: "two-bed", tab: "2 bed", noun: "a two-bed" },
  { category: "Three Bedrooms", slug: "three-bed", tab: "3 bed", noun: "a three-bed" },
  { category: "Four or More Bedrooms", slug: "four-plus-bed", tab: "4+ bed", noun: "a four-bed-plus home" },
] as const;

export type SizeSlug = (typeof SIZES)[number]["slug"];
export const DEFAULT_SIZE: SizeSlug = "one-bed";

/** Below this many recorded rents, a borough's figure is flagged as resting on a small sample. */
export const SMALL_SAMPLE = 100;

export interface SizeData {
  slug: SizeSlug;
  tab: string;
  noun: string;
  category: string;
  boroughs: Borough[];
  summary: Summary;
  /** Boroughs ONS gave no figure for, at this size. */
  missing: string[];
  /** Boroughs whose figure rests on fewer than SMALL_SAMPLE rents. */
  smallSample: string[];
  /** Rent as a share of pay, where earnings data was supplied. */
  afford: Afford | null;
}

export interface Afford {
  /** London median rent for this size over London full-time median monthly pay. */
  londonShare: number;
  londonPay: number;
  /** Boroughs with a share, least affordable first. */
  ranked: Borough[];
  under: number;
  /** Boroughs with a rent figure but no pay figure. */
  noPay: string[];
}

/** Rankings and headline figures for one home size. */
export function prepareSize(file: RentsFile, size: (typeof SIZES)[number], earnings?: EarningsFile): SizeData {
  const london = file.london.find((r) => r.name === size.category);
  const rows = file.bedrooms.find((b) => b.category === size.category)?.boroughs;
  if (!london || london.median == null || !rows) throw new Error(`No data for ${size.category}`);
  const boroughs = rankBoroughs(rows, london.median, earnings ? payLookup(earnings) : noPay);
  let afford: Afford | null = null;
  if (earnings) {
    const londonPay = weeklyToMonthly(earnings.london.weekly);
    const ranked = boroughs.filter((b) => b.share != null).sort((a, b) => b.share! - a.share!);
    afford = {
      londonShare: shareOf(london.median, londonPay),
      londonPay: Math.round(londonPay),
      ranked,
      under: ranked.filter((b) => b.share! < AFFORDABLE_SHARE).length,
      noPay: boroughs.filter((b) => b.share == null).map((b) => b.name),
    };
  }
  return {
    slug: size.slug,
    tab: size.tab,
    noun: size.noun,
    category: size.category,
    boroughs,
    summary: summarise(boroughs, london.median, london.count ?? 0),
    missing: rows.filter((r) => r.median == null).map((r) => r.name),
    smallSample: boroughs.filter((b) => b.count < SMALL_SAMPLE).map((b) => b.name),
    afford,
  };
}

export const prepareSizes = (file: RentsFile, earnings?: EarningsFile) =>
  SIZES.map((size) => prepareSize(file, size, earnings));

/** Everything the pages need, worked out once at build time. */
export function prepare(file: RentsFile) {
  const london = londonOneBed(file);
  const boroughs = rankBoroughs(file.boroughs, london.median!);
  const summary = summarise(boroughs, london.median!, london.count ?? 0);
  return { boroughs, summary, london: file.london, source: file.source };
}

/** "A", "A and B", "A, B and C". */
export function joinNames(names: string[]): string {
  if (names.length < 2) return names.join("");
  return names.slice(0, -1).join(", ") + " and " + names[names.length - 1];
}

/** How a ratio sounds when said aloud. */
export function ratioWords(ratio: number): string {
  if (ratio < 1.75) return `about ${ratio.toFixed(1)} times`;
  if (ratio < 2.25) return "about twice";
  if (ratio < 2.75) return "about two and a half times";
  return `about ${Math.round(ratio)} times`;
}

/** Rounds for the ear: to the nearest step (default £10). */
export const roundTo = (v: number, step = 10) => Math.round(v / step) * step;
