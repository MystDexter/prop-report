/**
 * Reads ONS ASHE Table 8 (earnings by place of residence, by local authority) and
 * writes src/data/earnings.json: full-time median gross weekly pay for London and
 * each borough, with ONS's coefficient of variation (CV) for each estimate.
 *
 * Usage: npm run data   (runs after the rents)
 * Inputs: data/raw/earnings/*-weekly-gross.xlsx and its *-weekly-gross-cv.xlsx twin
 * (tables 8.1a and 8.1b from the ONS download).
 */
import ExcelJS from "exceljs";
import { readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { EarningsFile } from "../src/lib/types";

const DIR = join(process.cwd(), "data", "raw", "earnings");
const OUT = join(process.cwd(), "src", "data", "earnings.json");
const SHEET = "Full-Time";
const LONDON = "E12000007";
const EXPECTED_BOROUGHS = 33;
/** ONS treats a CV over 20% as too unreliable to publish; we flag anything over 10%. */
const SHAKY_CV = 10;

const text = (v: ExcelJS.CellValue) => (v == null ? "" : String(typeof v === "object" && "richText" in v ? v.richText.map((t) => t.text).join("") : v).trim());
/** ONS marks suppressed estimates with "x" (or ".." / "-"); those become null. */
const num = (v: ExcelJS.CellValue) => (typeof v === "number" ? v : null);

interface Row { name: string; code: string; value: number | null }

async function readTable(file: string): Promise<{ title: string; rows: Row[] }> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(file);
  const ws = wb.getWorksheet(SHEET);
  if (!ws) throw new Error(`No "${SHEET}" sheet in ${file}`);
  const title = text(ws.getCell("A1").value);
  const rows: Row[] = [];
  ws.eachRow((row) => {
    const v = (row.values as ExcelJS.CellValue[]).slice(1);
    const code = text(v[1]).replace(/^'/, "");
    // Column D is the median.
    if (/^E09|^E12000007$/.test(code)) rows.push({ name: text(v[0]), code, value: num(v[3]) });
  });
  return { title, rows };
}

async function main() {
  const files = readdirSync(DIR);
  const valuesFile = files.find((f) => f.endsWith("-weekly-gross.xlsx"));
  const cvFile = files.find((f) => f.endsWith("-weekly-gross-cv.xlsx"));
  if (!valuesFile || !cvFile) throw new Error(`Expected *-weekly-gross.xlsx and *-weekly-gross-cv.xlsx in ${DIR}`);

  const values = await readTable(join(DIR, valuesFile));
  const cvs = await readTable(join(DIR, cvFile));
  const cvByCode = new Map(cvs.rows.map((r) => [r.code, r.value]));

  const london = values.rows.find((r) => r.code === LONDON);
  const boroughs = values.rows
    .filter((r) => r.code.startsWith("E09"))
    .map((r) => ({ name: r.name, code: r.code, weekly: r.value, cv: cvByCode.get(r.code) ?? null }));

  const problems: string[] = [];
  if (!london?.value) problems.push("London-wide median is missing");
  if (boroughs.length !== EXPECTED_BOROUGHS) problems.push(`Found ${boroughs.length} boroughs, expected ${EXPECTED_BOROUGHS}`);
  if (boroughs.filter((b) => b.weekly != null).length < 30) problems.push("Fewer than 30 boroughs have a figure");
  if (problems.length) throw new Error("Earnings checks failed:\n- " + problems.join("\n- "));

  const year = values.title.match(/(\d{4})\s*$/)?.[1] ?? "unknown";
  const out: EarningsFile = {
    source: {
      title: "Earnings and hours worked, place of residence by local authority: ASHE Table 8",
      // The ONS download names its edition (e.g. "2025revised"); keep the files named to match.
      edition: `${year} ${/provisional/i.test(valuesFile) ? "provisional" : "revised"}`,
      measure: "Median gross weekly pay, full-time employees, by place of residence",
      publisher: "Office for National Statistics",
      url: "https://www.ons.gov.uk/employmentandlabourmarket/peopleinwork/earningsandworkinghours/datasets/placeofresidencebylocalauthorityashetable8",
      shakyCv: SHAKY_CV,
    },
    london: { weekly: london!.value!, cv: cvByCode.get(LONDON) ?? null },
    boroughs,
  };
  writeFileSync(OUT, JSON.stringify(out, null, 2) + "\n");
  const gaps = boroughs.filter((b) => b.weekly == null).map((b) => b.name);
  const shaky = boroughs.filter((b) => (b.cv ?? 0) > SHAKY_CV).map((b) => b.name);
  console.log(`Wrote ${OUT}: ${boroughs.length - gaps.length} of ${boroughs.length} boroughs (${out.source.edition}).`);
  if (gaps.length) console.log(`  No figure: ${gaps.join(", ")}`);
  if (shaky.length) console.log(`  CV over ${SHAKY_CV}%: ${shaky.join(", ")}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
