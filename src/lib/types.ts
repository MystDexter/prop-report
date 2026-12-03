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
  /** Full-time median gross monthly pay of residents (null where ONS published none). */
  payMonthly: number | null;
  /** ONS's coefficient of variation for that pay figure, in %. */
  payCv: number | null;
  /** Median rent as a percentage of payMonthly, to one decimal place. */
  share: number | null;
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

/** ONS ASHE earnings by place of residence. Weekly pay in £; CV is ONS's coefficient of variation, in %. */
export interface EarningsFile {
  source: {
    title: string;
    edition: string;
    measure: string;
    publisher: string;
    url: string;
    /** CV (%) above which a borough's pay figure is flagged as less precise. */
    shakyCv: number;
  };
  london: { weekly: number; cv: number | null };
  boroughs: { name: string; code: string; weekly: number | null; cv: number | null }[];
}

/** TfL journey times from each borough's centre point to a few central hubs, in minutes. */
export interface CommuteFile {
  source: {
    title: string;
    publisher: string;
    url: string;
    licence: string;
    method: string;
    /** The weekday the journeys were planned for, YYYY-MM-DD. */
    queriedFor: string;
  };
  hubs: { id: string; name: string; area: string }[];
  boroughs: { name: string; code: string; minutes: Record<string, number> }[];
}
