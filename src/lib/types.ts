/** One row of an ONS rent table. Values are £ per month; null where ONS suppressed them. */
export interface RentRow {
  name: string;
  count: number | null;
  mean: number | null;
  lowerQuartile: number | null;
  median: number | null;
  upperQuartile: number | null;
}

export interface RentsFile {
  source: {
    title: string;
    period: string;
    publisher: string;
    url: string;
    file: string;
  };
  /** London-wide figures by bedroom category. */
  london: RentRow[];
  /** One-bedroom figures, one row per borough (the Watch view's data). */
  boroughs: RentRow[];
  /** Every home size, in ONS order, one row per borough. Suppressed figures are null. */
  bedrooms: { category: string; boroughs: RentRow[] }[];
}

/** A borough with a median, as the charts use it. Quartiles can be missing for very small samples. */
export interface Borough {
  name: string;
  count: number;
  mean: number;
  lq: number | null;
  median: number;
  uq: number | null;
  rank: number;
  /** Median as a whole-number percentage above (+) or below (-) the London one-bed median. */
  vsLondonPct: number;
}

export interface Summary {
  londonMedian: number;
  londonCount: number;
  top: { names: string[]; median: number };
  bottom: { names: string[]; median: number };
  ratio: number;
  spread: number;
  aboveLondon: number;
  boroughCount: number;
}
