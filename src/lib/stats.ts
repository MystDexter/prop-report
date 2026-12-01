import type { Borough, RentRow, RentsFile, Summary } from "./types";

export const ONE_BED = "One Bedroom";

/** Boroughs ranked by median, highest first; ties broken by mean. */
export function rankBoroughs(rows: RentRow[], londonMedian: number): Borough[] {
  return rows
    .filter((r) => r.median != null)
    .map((r) => ({
      name: r.name,
      count: r.count ?? 0,
      mean: r.mean ?? r.median!,
      lq: r.lowerQuartile ?? r.median!,
      median: r.median!,
      uq: r.upperQuartile ?? r.median!,
    }))
    .sort((a, b) => b.median - a.median || b.mean - a.mean)
    .map((r, i) => ({
      ...r,
      rank: i + 1,
      vsLondonPct: Math.round((r.median / londonMedian - 1) * 100),
    }));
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
