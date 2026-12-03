import { describe, expect, it } from "vitest";
import commuteJson from "../data/commute.json";
import { commuteView } from "./commute";
import type { CommuteFile } from "./types";
import rents from "../data/rents.json";
import type { RentsFile } from "./types";
import { joinNames, prepare, prepareSizes, rankBoroughs, ratioWords, roundTo, summarise } from "./stats";

const file = rents as RentsFile;

describe("rankBoroughs", () => {
  const rows = [
    { name: "A", count: 10, mean: 1100, lowerQuartile: 900, median: 1000, upperQuartile: 1200 },
    { name: "B", count: 10, mean: 1600, lowerQuartile: 1400, median: 1500, upperQuartile: 1700 },
    { name: "C", count: 10, mean: 1700, lowerQuartile: 1400, median: 1500, upperQuartile: 1800 },
    { name: "D", count: 10, mean: null, lowerQuartile: null, median: null, upperQuartile: null },
  ];

  it("ranks by median, breaks ties by mean and drops suppressed rows", () => {
    const ranked = rankBoroughs(rows, 1250);
    expect(ranked.map((r) => r.name)).toEqual(["C", "B", "A"]);
    expect(ranked.map((r) => r.rank)).toEqual([1, 2, 3]);
  });

  it("works out the difference from London", () => {
    const [c, , a] = rankBoroughs(rows, 1250);
    expect(c.vsLondonPct).toBe(20);
    expect(a.vsLondonPct).toBe(-20);
  });
});

describe("summarise", () => {
  it("names every borough tied at the top or bottom", () => {
    const boroughs = rankBoroughs(
      [
        { name: "X", count: 1, mean: 2000, lowerQuartile: 1, median: 2000, upperQuartile: 3000 },
        { name: "Y", count: 1, mean: 1000, lowerQuartile: 1, median: 1000, upperQuartile: 3000 },
        { name: "Z", count: 1, mean: 1000, lowerQuartile: 1, median: 1000, upperQuartile: 3000 },
      ],
      1500,
    );
    const s = summarise(boroughs, 1500, 30);
    expect(s.top.names).toEqual(["X"]);
    expect(s.bottom.names.sort()).toEqual(["Y", "Z"]);
    expect(s.ratio).toBe(2);
    expect(s.spread).toBe(1000);
    expect(s.aboveLondon).toBe(1);
  });
});

describe("the published ONS figures", () => {
  const { boroughs, summary } = prepare(file);

  it("covers all 33 boroughs", () => {
    expect(boroughs).toHaveLength(33);
  });

  it("matches the spreadsheet", () => {
    expect(summary.londonMedian).toBe(1600);
    expect(summary.londonCount).toBe(17310);
    expect(summary.top).toEqual({ names: ["Kensington and Chelsea"], median: 2578 });
    expect(summary.bottom.names.sort()).toEqual(["Bexley", "Croydon", "Havering"]);
    expect(summary.bottom.median).toBe(1250);
    expect(summary.ratio).toBe(2.1);
    expect(summary.spread).toBe(1328);
    expect(summary.aboveLondon).toBe(14);
  });
});

describe("helpers", () => {
  it("joins names the way a sentence does", () => {
    expect(joinNames(["A"])).toBe("A");
    expect(joinNames(["A", "B"])).toBe("A and B");
    expect(joinNames(["A", "B", "C"])).toBe("A, B and C");
  });

  it("says ratios and rounds figures for the ear", () => {
    expect(ratioWords(2.06)).toBe("about twice");
    expect(ratioWords(1.5)).toBe("about 1.5 times");
    expect(roundTo(2578)).toBe(2580);
    expect(roundTo(15936, 100)).toBe(15900);
  });
});

describe("recorded narration", () => {
  it("matches the current captions, so no chapter plays stale audio", async () => {
    const { buildShortData, chapterSentences } = await import("./short");
    const narration = (await import("../data/narration.json")).default as { chapters: ({ text: string } | null)[] };
    const texts = chapterSentences(buildShortData()).map((s) => s.join(" "));
    narration.chapters.forEach((c, i) => {
      if (c) expect(c.text, `chapter ${i + 1} audio is out of date: run npm run narration`).toBe(texts[i]);
    });
  });
});

describe("toSpoken", () => {
  it("says pounds, and maps every caption character onto the spoken text", async () => {
    const { toSpoken } = await import("./spoken");
    const caption = "About £1,600 a month, or £15,900 a year.";
    const { spoken, map } = toSpoken(caption);
    expect(spoken).toBe("About 1,600 pounds a month, or 15,900 pounds a year.");
    expect(map).toHaveLength(caption.length);
    // Each kept character lands on the same character in the spoken text.
    [...caption].forEach((ch, i) => {
      if (ch !== "£") expect(spoken[map[i]]).toBe(ch);
    });
    expect(spoken[map[caption.indexOf("£")]]).toBe("1");
  });
});

describe("borough outlines", () => {
  it("has one shape for every borough in the rent data, with matching names", async () => {
    const geo = (await import("../../data/geo/london-boroughs.json")).default as { features: { properties: { borough: string } }[] };
    const shapes = geo.features.map((f) => f.properties.borough).sort();
    const boroughs = file.boroughs.map((b) => b.name).sort();
    expect(shapes).toEqual(boroughs);
  });
});

describe("home sizes", () => {
  it("prepares every ONS home size, leaving out boroughs with no published figure", async () => {
    const { SIZES } = await import("./stats");
    const sizes = prepareSizes(file);
    expect(sizes.map((s) => s.slug)).toEqual(SIZES.map((s) => s.slug));
    for (const s of sizes) {
      expect(s.boroughs.length + s.missing.length).toBe(33);
      expect(s.boroughs.every((b) => b.median > 0)).toBe(true);
    }
    const room = sizes.find((s) => s.slug === "room")!;
    expect(room.missing).toEqual(["City of London"]);
    // Small samples are flagged; a median can come without quartiles.
    expect(room.smallSample.length).toBeGreaterThan(0);
    expect(room.boroughs.some((b) => b.lq == null)).toBe(true);
  });

  it("keeps the one-bed figures the site has always shown", async () => {
    const oneBed = prepareSizes(file).find((s) => s.slug === "one-bed")!;
    expect(oneBed.summary.londonMedian).toBe(1600);
    expect(oneBed.summary.top.median).toBe(2578);
    expect(oneBed.missing).toEqual([]);
    expect(oneBed.smallSample).toEqual(["City of London"]);
  });
});

describe("affordability", () => {
  it("reads the ONS earnings file", async () => {
    const earnings = (await import("../data/earnings.json")).default as import("./types").EarningsFile;
    expect(earnings.source.edition).toBe("2025 revised");
    expect(earnings.london.weekly).toBe(906.6);
    expect(earnings.boroughs).toHaveLength(33);
    // Every borough name matches the rent data, so pay joins to rent.
    expect(earnings.boroughs.map((b) => b.name).sort()).toEqual(file.boroughs.map((b) => b.name).sort());
    expect(earnings.boroughs.filter((b) => b.weekly == null).map((b) => b.name)).toEqual(["City of London"]);
  });

  it("works out rent as a share of residents' full-time pay", async () => {
    const earnings = (await import("../data/earnings.json")).default as import("./types").EarningsFile;
    const { prepareSizes, weeklyToMonthly, shareOf } = await import("./stats");
    const oneBed = prepareSizes(file, earnings).find((s) => s.slug === "one-bed")!;
    const a = oneBed.afford!;
    expect(weeklyToMonthly(906.6)).toBeCloseTo(3928.6, 1);
    expect(a.londonShare).toBe(shareOf(1600, weeklyToMonthly(906.6)));
    expect(a.londonShare).toBe(40.7);
    expect(a.ranked).toHaveLength(32);
    expect(a.ranked[0].name).toBe("Westminster");
    expect(a.ranked.at(-1)!.name).toBe("Bromley");
    expect(a.under).toBe(0);
    expect(a.noPay).toEqual(["City of London"]);
    const brent = oneBed.boroughs.find((b) => b.name === "Brent")!;
    expect(brent.share).toBe(49.7); // £1,695 over £787.80 a week (about £3,414 a month)
  });
});

describe("commute", () => {
  const commute = commuteJson as CommuteFile;
  const oneBed = prepareSizes(rents as RentsFile).find((s) => s.slug === "one-bed")!;

  it("has a time to every hub for all 33 boroughs", () => {
    expect(commute.boroughs).toHaveLength(33);
    for (const b of commute.boroughs) {
      for (const h of commute.hubs) expect(b.minutes[h.id]).toBeGreaterThan(0);
    }
  });

  it("ranks quickest first and finds good-value boroughs", () => {
    const c = commuteView(commute, "bank", oneBed);
    expect(c.ranked[0].name).toBe("City of London");
    expect(c.frontier[0].name).toBe("City of London");
    // Nothing on the frontier is beaten on both counts.
    for (const p of c.frontier) {
      expect(c.points.some((q) => q.minutes < p.minutes && q.median < p.median)).toBe(false);
    }
    expect(c.frontier.map((p) => p.name)).toContain("Tower Hamlets");
  });

  it("falls back to the first hub for an unknown id", () => {
    expect(commuteView(commute, "nowhere", oneBed).hub.id).toBe(commute.hubs[0].id);
  });
});
