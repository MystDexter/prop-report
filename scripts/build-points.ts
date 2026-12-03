// Works out one representative point per borough for the commute lookup:
// the area centroid of its outline, nudged inside if it falls outside.
// Run: npm run points (writes data/geo/borough-points.json)
import { readFileSync, writeFileSync } from "node:fs";
import { geoIdentity, geoPath, geoContains } from "d3-geo";
import type { FeatureCollection, Geometry } from "geojson";

const SCALE = Math.cos((51.5 * Math.PI) / 180);
const geo = JSON.parse(
  readFileSync("data/geo/london-boroughs.json", "utf8"),
) as FeatureCollection<Geometry, { borough: string; code: string }>;

// The outlines are stored with longitude scaled, so they are flat: treat as planar.
const path = geoPath(geoIdentity());
const round = (n: number) => Math.round(n * 1e4) / 1e4;

const points = geo.features.map((f) => {
  let [x, y] = path.centroid(f);
  if (!geoContains(f, [x, y])) {
    // Fall back to the middle of the bounding box's widest inside run.
    const [[x0, y0], [x1, y1]] = path.bounds(f);
    let best: [number, number] | null = null;
    for (let t = 0.05; t < 1 && !best; t += 0.05) {
      const yy = y0 + (y1 - y0) * t;
      for (let s = 0.05; s < 1; s += 0.05) {
        const xx = x0 + (x1 - x0) * s;
        if (geoContains(f, [xx, yy])) { best = [xx, yy]; break; }
      }
    }
    if (!best) throw new Error(`No inside point for ${f.properties.borough}`);
    [x, y] = best;
    console.warn(`${f.properties.borough}: centroid outside, used ${best}`);
  }
  return { borough: f.properties.borough, code: f.properties.code, lat: round(y), lon: round(x / SCALE) };
});

if (points.length !== 33) throw new Error(`Expected 33 boroughs, got ${points.length}`);
writeFileSync(
  "data/geo/borough-points.json",
  JSON.stringify({ note: "Area centroid of each borough outline (WGS84). Used as the start point for commute times.", points }, null, 2) + "\n",
);
console.log(`Wrote ${points.length} borough points`);
