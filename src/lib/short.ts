import rents from "../data/rents.json";
import type { RentsFile } from "./types";
import { joinNames, prepare, ratioWords, roundTo } from "./stats";
import { money } from "./format";
import type { MapShapes } from "./geo";

export interface ShortBorough {
  name: string;
  median: number;
  count: number;
  vsLondonPct: number;
}

export interface ShortData {
  period: string;
  londonMedian: number;
  londonCount: number;
  topNames: string;
  topMedian: number;
  bottomNames: string;
  bottomMedian: number;
  ratio: number;
  spread: number;
  aboveLondon: number;
  boroughCount: number;
  cityCount: number;
  /** Figures as the captions say them: rounded the way a person would. */
  said: {
    london: number;
    kc: number;
    westminster: number;
    bottom: number;
    spread: number;
    gapYear: number;
    ratioWords: string;
  };
  /** Ranked, priciest first. */
  boroughs: ShortBorough[];
  /** Filled in by the page; the narration script doesn't need it. */
  map?: MapShapes;
}

/** Everything the Watch view needs, worked out at build time from the ONS data. */
export function buildShortData(
  file: RentsFile = rents as RentsFile,
): ShortData {
  const { boroughs, summary: s, source } = prepare(file);
  const median = (name: string) =>
    boroughs.find((b) => b.name === name)?.median ?? 0;
  return {
    period: source.period,
    londonMedian: s.londonMedian,
    londonCount: s.londonCount,
    topNames: joinNames(s.top.names),
    topMedian: s.top.median,
    bottomNames: joinNames(s.bottom.names),
    bottomMedian: s.bottom.median,
    ratio: s.ratio,
    spread: s.spread,
    aboveLondon: s.aboveLondon,
    boroughCount: s.boroughCount,
    cityCount: boroughs.find((b) => b.name === "City of London")?.count ?? 0,
    said: {
      london: roundTo(s.londonMedian),
      kc: roundTo(median("Kensington and Chelsea")),
      westminster: roundTo(median("Westminster")),
      bottom: roundTo(s.bottom.median),
      spread: roundTo(s.spread),
      gapYear: roundTo(s.spread * 12, 100),
      ratioWords: ratioWords(s.top.median / s.bottom.median),
    },
    boroughs: boroughs.map((b) => ({
      name: b.name,
      median: b.median,
      count: b.count,
      vsLondonPct: b.vsLondonPct,
    })),
  };
}

/**
 * The caption sentences for each chapter, in order. The player shows these and
 * the narration script sends exactly these words to ElevenLabs, so they can't drift.
 */
export function chapterSentences(d: ShortData): string[][] {
  return [
    [
      `Across London, a typical one-bed rents for about ${money(d.said.london)} a month.`,
      "But which borough you live in changes that a lot.",
    ],
    [
      "Each borough is coloured by its median one-bed rent.",
      "The stronger the colour, the more you pay.",
    ],
    [
      `Kensington and Chelsea leads at about ${money(d.said.kc)} a month.`,
      `Westminster is close behind at about ${money(d.said.westminster)}.`,
    ],
    [
      `At the other end, ${d.bottomNames} each sit at about ${money(d.said.bottom)} a month.`,
    ],
    [
      `So the priciest borough costs ${d.said.ratioWords} as much as the cheapest.`,
      `That is a gap of about ${money(d.said.spread)} a month, or about ${money(d.said.gapYear)} a year.`,
    ],
    [
      "Each column is one borough, from priciest to cheapest.",
      `The highlighted ones cost more than the London median of about ${money(d.said.london)}.`,
    ],
  ];
}

/** Narration audio made by scripts/build-narration.ts, one entry per chapter. */
export interface NarrationChapter {
  /** The exact caption text the audio speaks. If the captions change, the audio is stale and isn't used. */
  text: string;
  file: string;
  /** Length of the speech in seconds. */
  duration: number;
  /** Start time in seconds of each character of `text`. */
  charTimes: number[];
}

export interface NarrationFile {
  voiceId: string | null;
  modelId: string | null;
  chapters: (NarrationChapter | null)[];
}
