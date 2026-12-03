import rents from "@/data/rents.json";
import earningsJson from "@/data/earnings.json";
import commuteJson from "@/data/commute.json";
import type { CommuteFile, EarningsFile, RentsFile } from "@/lib/types";
import { prepareSizes } from "@/lib/stats";
import { boroughShapes } from "@/lib/geo";
import { Dashboard } from "@/components/Dashboard";
import { DataNotes } from "@/components/DataNotes";

const file = rents as RentsFile;
const earnings = earningsJson as EarningsFile;
const commute = commuteJson as CommuteFile;
// Every home size is worked out at build time; the page switches between them in the browser.
const sizes = prepareSizes(file, earnings);
const map = boroughShapes();

export default function Home() {
  return (
    <main>
      <div className="wrap">
        <Dashboard sizes={sizes} map={map} period={file.source.period} payEdition={earnings.source.edition} commute={commute} />
        <DataNotes source={file.source} earnings={earnings.source} commute={commute.source} />
      </div>
    </main>
  );
}
