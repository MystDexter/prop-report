/**
 * Builds data/geo/london-boroughs.json from the ONS "Local Authority Districts"
 * boundaries for the whole UK (GeoJSON, WGS84).
 *
 * Usage: npm run geo -- path/to/Local_Authority_Districts_..._BSC.geojson
 *
 * Keeps the 33 London boroughs (codes starting E09), rounds coordinates to 4
 * decimal places (about 7 m, invisible at this map's size) and scales longitudes
 * by cos(51.5°) so a flat projection keeps London's proportions.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Feature, FeatureCollection, MultiPolygon, Polygon, Position } from "geojson";

const OUT = join(process.cwd(), "data", "geo", "london-boroughs.json");
const K = Math.cos((51.5 * Math.PI) / 180);

type Props = Record<string, string | number>;

function codeAndName(p: Props): [string, string] {
  // Field names carry the boundary year (LAD25CD, LAD24CD...), so find them by pattern.
  const cd = Object.keys(p).find((k) => /^LAD\d{2}CD$/.test(k));
  const nm = Object.keys(p).find((k) => /^LAD\d{2}NM$/.test(k));
  if (!cd || !nm) throw new Error("Expected LADyyCD and LADyyNM fields in the boundaries file");
  return [String(p[cd]), String(p[nm])];
}

const round = (v: number) => Math.round(v * 1e4) / 1e4;

function ring(r: Position[]): Position[] {
  const out: Position[] = [];
  for (const [lon, lat] of r) {
    const pt = [round(lon * K), round(lat)];
    const prev = out.at(-1);
    if (!prev || prev[0] !== pt[0] || prev[1] !== pt[1]) out.push(pt);
  }
  return out;
}

function main() {
  const file = process.argv[2];
  if (!file) throw new Error("Pass the path to the ONS boundaries GeoJSON");
  const uk = JSON.parse(readFileSync(file, "utf8")) as FeatureCollection<Polygon | MultiPolygon, Props>;

  const features: Feature<Polygon | MultiPolygon, { borough: string; code: string }>[] = [];
  for (const f of uk.features) {
    const [code, name] = codeAndName(f.properties);
    if (!code.startsWith("E09")) continue;
    const g = f.geometry;
    const geometry: Polygon | MultiPolygon =
      g.type === "Polygon"
        ? { type: "Polygon", coordinates: g.coordinates.map(ring) }
        : { type: "MultiPolygon", coordinates: g.coordinates.map((poly) => poly.map(ring)) };
    features.push({ type: "Feature", properties: { borough: name, code }, geometry });
  }
  if (features.length !== 33) throw new Error(`Found ${features.length} London boroughs, expected 33`);
  features.sort((a, b) => a.properties.code.localeCompare(b.properties.code));

  const out = {
    type: "FeatureCollection",
    note: "London boroughs from ONS Local Authority Districts boundaries (Open Government Licence). Longitudes scaled by cos(51.5°).",
    features,
  };
  writeFileSync(OUT, JSON.stringify(out));
  console.log(`Wrote ${OUT}: ${features.length} boroughs.`);
}

try {
  main();
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
}
