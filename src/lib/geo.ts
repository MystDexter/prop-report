import { geoIdentity, geoPath, type GeoProjection } from "d3-geo";
import type { FeatureCollection, Polygon, MultiPolygon } from "geojson";
import raw from "../../data/geo/london-boroughs.json";

export interface Shape {
  name: string;
  d: string;
  /** Centroid in map units. */
  cx: number;
  cy: number;
}

export interface MapShapes {
  width: number;
  height: number;
  shapes: Shape[];
}

/**
 * Projects the borough outlines once, at build time, so the browser gets
 * ready-made SVG paths and no geo code. Longitudes in the file are already
 * scaled by cos(51.5°), so a flat projection keeps London's proportions.
 */
export function boroughShapes(width = 1000): MapShapes {
  const geo = raw as unknown as FeatureCollection<Polygon | MultiPolygon, { borough: string }>;
  // d3's identity transform supports fitWidth at runtime; its type definition omits it.
  const projection = (geoIdentity().reflectY(true) as unknown as GeoProjection).fitWidth(width, geo);
  const path = geoPath(projection);
  const height = Math.ceil(path.bounds(geo)[1][1]) + 2;
  const shapes = geo.features.map((f) => {
    const [cx, cy] = path.centroid(f);
    return { name: f.properties.borough, d: path(f) ?? "", cx: Math.round(cx), cy: Math.round(cy) };
  });
  return { width, height, shapes };
}
