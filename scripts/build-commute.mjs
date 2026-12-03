// Fetches public-transport journey times from each borough to each hub
// using the TfL Journey Planner, for a weekday morning, and writes
// src/data/commute.json. Plain Node (18+), no dependencies.
// Run: npm run commute   (reads TFL_APP_KEY from .env.local)
import { readFileSync, writeFileSync } from "node:fs";

export const HUBS = [
  { id: "bank", name: "Bank", area: "the City", stop: "940GZZLUBNK" },
  { id: "canary-wharf", name: "Canary Wharf", area: "Docklands", stop: "940GZZLUCYF" },
  { id: "kings-cross", name: "King's Cross", area: "King's Cross", stop: "940GZZLUKSX" },
  { id: "westminster", name: "Westminster", area: "Westminster", stop: "940GZZLUWSM" },
];
const ARRIVE_BY = "0900";
const KEY = process.env.TFL_APP_KEY;
const BASE = process.env.TFL_API_BASE || "https://api.tfl.gov.uk";

// Next Tuesday: a normal weekday, inside TfL's timetable window.
function nextTuesday() {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + (((2 - d.getUTCDay() + 7) % 7) || 7));
  return d.toISOString().slice(0, 10).replaceAll("-", "");
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function journey(from, stop, date) {
  const url = new URL(`${BASE}/Journey/JourneyResults/${from.lat},${from.lon}/to/${stop}`);
  url.search = new URLSearchParams({
    date, time: ARRIVE_BY, timeIs: "Arriving", journeyPreference: "LeastTime",
    ...(KEY ? { app_key: KEY } : {}),
  }).toString();
  for (let attempt = 1; attempt <= 4; attempt++) {
    const res = await fetch(url, { headers: { "cache-control": "no-cache" } });
    if (res.ok) {
      const body = await res.json();
      const times = (body.journeys ?? []).map((j) => j.duration).filter(Number.isFinite);
      if (!times.length) throw new Error(`No journeys from ${from.borough} to ${stop}`);
      return Math.min(...times);
    }
    if (res.status === 429 || res.status >= 500) { await sleep(2000 * attempt); continue; }
    throw new Error(`TfL ${res.status} for ${from.borough} -> ${stop}: ${(await res.text()).slice(0, 200)}`);
  }
  throw new Error(`TfL kept failing for ${from.borough} -> ${stop}`);
}

const { points } = JSON.parse(readFileSync("data/geo/borough-points.json", "utf8"));
const date = nextTuesday();
if (!KEY) console.warn("No TFL_APP_KEY: using anonymous access (slower).");

const boroughs = [];
for (const p of points) {
  const minutes = {};
  for (const hub of HUBS) {
    minutes[hub.id] = await journey(p, hub.stop, date);
    await sleep(KEY ? 150 : 1300);
  }
  boroughs.push({ name: p.borough, code: p.code, minutes });
  console.log(p.borough.padEnd(24), HUBS.map((h) => `${h.id}:${minutes[h.id]}`).join("  "));
}

writeFileSync("src/data/commute.json", JSON.stringify({
  source: {
    title: "TfL Journey Planner",
    publisher: "Transport for London",
    url: "https://api-portal.tfl.gov.uk/",
    licence: "Powered by TfL Open Data. Contains OS data © Crown copyright and database rights.",
    method: `Fastest public-transport journey from each borough's centre point, arriving by ${ARRIVE_BY.slice(0, 2)}:${ARRIVE_BY.slice(2)} on a weekday, including walking at each end.`,
    queriedFor: `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6)}`,
  },
  hubs: HUBS.map(({ id, name, area }) => ({ id, name, area })),
  boroughs,
}, null, 2) + "\n");
console.log(`Wrote src/data/commute.json (${boroughs.length} boroughs, ${HUBS.length} hubs)`);
