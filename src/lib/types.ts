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
  /** One-bedroom figures, one row per borough. */
  boroughs: RentRow[];
}

/** A borough with every figure present, as the charts use it. */
export interface Borough {
  name: string;
  count: number;
  mean: number;
  lq: number;
  median: number;
  uq: number;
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
