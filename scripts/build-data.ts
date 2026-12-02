/**
 * Reads the ONS "Private rental market in London" spreadsheet and writes
 * src/data/rents.json, the only data the site uses.
 *
 * Usage: npm run data [-- path/to/file.xlsx]
 * With no path it uses the newest .xlsx in data/raw/.
 */
import ExcelJS from "exceljs";
import { readdirSync, statSync, writeFileSync, mkdirSync } from "node:fs";
import { join, basename } from "node:path";
import type { RentRow, RentsFile } from "../src/lib/types";

const RAW_DIR = join(process.cwd(), "data", "raw");
const OUT = join(process.cwd(), "src", "data", "rents.json");
const EXPECTED_BOROUGHS = 33;
const CATEGORIES = [
  "Room",
  "Studio",
  "One Bedroom",
  "Two Bedrooms",
  "Three Bedrooms",
  "Four or More Bedrooms",
];

function pickFile(): string {
  const arg = process.argv[2];
  if (arg) return arg;
  const files = readdirSync(RAW_DIR)
    .filter((f) => f.endsWith(".xlsx"))
    .map((f) => join(RAW_DIR, f))
    .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
  if (!files.length) throw new Error(`No .xlsx file in ${RAW_DIR}`);
  return files[0];
}

/** ONS marks suppressed or unavailable cells with "-", "." or "..". */
function num(v: ExcelJS.CellValue): number | null {
  if (typeof v === "number") return v;
  if (typeof v === "string" && /^-?\d+(\.\d+)?$/.test(v.trim())) return Number(v);
  return null;
}

function text(v: ExcelJS.CellValue): string {
  if (v == null) return "";
  if (typeof v === "object" && "richText" in v) return v.richText.map((t) => t.text).join("").trim();
  return String(v).trim();
}

/** Finds the header row (the one whose first cell matches `firstHeader`) and returns the rows under it. */
function rowsUnder(ws: ExcelJS.Worksheet, firstHeader: string): ExcelJS.CellValue[][] {
  const out: ExcelJS.CellValue[][] = [];
  let started = false;
  ws.eachRow((row) => {
    const values = (row.values as ExcelJS.CellValue[]).slice(1);
    if (!started) {
      if (text(values[0]) === firstHeader) started = true;
      return;
    }
    if (text(values[0])) out.push(values);
  });
  if (!started) throw new Error(`Header "${firstHeader}" not found on sheet "${ws.name}"`);
  return out;
}

function toRow(name: string, values: ExcelJS.CellValue[]): RentRow {
  const [count, mean, lowerQuartile, median, upperQuartile] = values.map(num);
  return { name, count, mean, lowerQuartile, median, upperQuartile };
}

async function main() {
  const file = pickFile();
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(file);

  const cover = wb.getWorksheet("Cover sheet");
  const title = cover ? text(cover.getCell("A1").value) : "";
  const period = title.replace(/^Private Rental Market in London:\s*/i, "") || "unknown period";

  const s1 = wb.getWorksheet("1");
  const s2 = wb.getWorksheet("2");
  if (!s1 || !s2) throw new Error("Expected worksheets named 1 and 2");

  const london = rowsUnder(s1, "Bedroom Category")
    .filter((v) => CATEGORIES.includes(text(v[0])))
    .map((v) => toRow(text(v[0]), v.slice(1, 6)));

  // Every borough row, for every home size. One-bed feeds the Watch view, so it must be complete;
  // other sizes may have boroughs ONS suppressed for too few rents, which the site shows as gaps.
  const allRows = rowsUnder(s2, "Borough");
  const bySize = (category: string) =>
    allRows.filter((v) => text(v[1]) === category).map((v) => toRow(text(v[0]), v.slice(2, 7)));
  const bedrooms = CATEGORIES.map((category) => ({ category, boroughs: bySize(category) }));
  const boroughs = bySize("One Bedroom");

  // Checks: fail loudly rather than publish a broken page.
  const problems: string[] = [];
  if (london.length !== CATEGORIES.length) problems.push(`London table has ${london.length} categories, expected ${CATEGORIES.length}`);
  for (const r of london) if (r.median == null) problems.push(`London ${r.name} median is missing`);
  for (const { category, boroughs: rows } of bedrooms) {
    if (rows.length !== EXPECTED_BOROUGHS) problems.push(`${category}: found ${rows.length} boroughs, expected ${EXPECTED_BOROUGHS}`);
    const shown = rows.filter((r) => r.median != null);
    if (shown.length < 2) problems.push(`${category}: fewer than two boroughs have a median`);
    for (const b of shown) {
      if (b.lowerQuartile != null && b.upperQuartile != null &&
          !(b.lowerQuartile <= b.median! && b.median! <= b.upperQuartile)) {
        problems.push(`${category}, ${b.name}: quartiles out of order`);
      }
    }
  }
  for (const b of boroughs) if (b.median == null) problems.push(`One Bedroom, ${b.name}: median is suppressed or missing`);
  if (problems.length) throw new Error("Data checks failed:\n- " + problems.join("\n- "));

  const out: RentsFile = {
    source: {
      title: title || "Private Rental Market in London",
      period,
      publisher: "Office for National Statistics",
      url: "https://www.ons.gov.uk/economy/inflationandpriceindices/adhocs/3389privaterentalmarketinlondonapril2025tomarch2026",
      file: basename(file),
    },
    london,
    boroughs,
    bedrooms,
  };
  mkdirSync(join(process.cwd(), "src", "data"), { recursive: true });
  writeFileSync(OUT, JSON.stringify(out, null, 2) + "\n");
  console.log(`Wrote ${OUT}: ${boroughs.length} boroughs, ${london.length} London categories (${period}).`);
  for (const { category, boroughs: rows } of bedrooms) {
    const gaps = rows.filter((r) => r.median == null).map((r) => r.name);
    if (gaps.length) console.log(`  ${category}: no figure for ${gaps.join(", ")}`);
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
