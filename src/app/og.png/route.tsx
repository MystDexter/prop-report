import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import rents from "@/data/rents.json";
import type { RentsFile } from "@/lib/types";
import { joinNames, prepare } from "@/lib/stats";
import { boroughShapes } from "@/lib/geo";
import { money } from "@/lib/format";

// The preview card shown when a link to the site is shared, drawn once at build time.
// A route named og.png (rather than the opengraph-image convention) so the static
// export writes a file with a .png extension, which every host serves as an image.
export const dynamic = "force-static";
const size = { width: 1200, height: 630 };

const BLUE = "#348ced";
const font = (file: string) =>
  readFile(join(process.cwd(), "node_modules/@expo-google-fonts/jetbrains-mono", file));

/** The borough map as an SVG data URL, shaded like the site's map. */
function mapSvg(boroughs: { name: string; median: number }[]) {
  const map = boroughShapes(600);
  const byName = new Map(boroughs.map((b) => [b.name, b.median]));
  const meds = boroughs.map((b) => b.median);
  const lo = Math.min(...meds), hi = Math.max(...meds);
  const paths = map.shapes
    .map((s) => {
      const m = byName.get(s.name);
      const opacity = m == null ? 0.15 : (0.12 + ((m - lo) / (hi - lo || 1)) * 0.88).toFixed(3);
      return `<path d="${s.d}" fill="${BLUE}" fill-opacity="${opacity}" stroke="#111110" stroke-width="1.4"/>`;
    })
    .join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${map.width} ${map.height}">${paths}</svg>`;
  return { src: `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`, ratio: map.height / map.width };
}

export async function GET() {
  const { boroughs, summary: s, source } = prepare(rents as RentsFile);
  const [regular, bold] = await Promise.all([
    font("400Regular/JetBrainsMono_400Regular.ttf"),
    font("700Bold/JetBrainsMono_700Bold.ttf"),
  ]);
  const map = mapSvg(boroughs);
  const mapWidth = 560;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#111110", color: "#f1efe9", fontFamily: "JetBrains Mono", padding: 56 }}>
        <div style={{ display: "flex", flexDirection: "column", width: 560, justifyContent: "space-between" }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 18, color: "#a5a197", letterSpacing: 1, textTransform: "uppercase" }}>
              London private rents · {source.period}
            </div>
            <div style={{ fontSize: 52, fontWeight: 700, lineHeight: 1.1, marginTop: 18 }}>What a one-bed costs in London</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 96, fontWeight: 700, color: BLUE, lineHeight: 1 }}>{money(s.londonMedian)}</div>
            <div style={{ fontSize: 22, color: "#a5a197", marginTop: 10 }}>median monthly rent, all of London</div>
            <div style={{ display: "flex", flexDirection: "column", fontSize: 22, marginTop: 28, gap: 6 }}>
              <div style={{ display: "flex" }}>Priciest: {joinNames(s.top.names)} {money(s.top.median)}</div>
              <div style={{ display: "flex" }}>Cheapest: {money(s.bottom.median)} in {s.bottom.names.length} boroughs</div>
            </div>
          </div>
        </div>
        <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "flex-end" }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- satori draws plain <img>; next/image doesn't apply */}
          <img src={map.src} width={mapWidth} height={Math.round(mapWidth * map.ratio)} alt="" />
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "JetBrains Mono", data: regular, weight: 400, style: "normal" },
        { name: "JetBrains Mono", data: bold, weight: 700, style: "normal" },
      ],
    },
  );
}
