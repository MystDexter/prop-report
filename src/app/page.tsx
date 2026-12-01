import rents from "@/data/rents.json";
import type { RentsFile } from "@/lib/types";
import { joinNames, prepare } from "@/lib/stats";
import { boroughShapes } from "@/lib/geo";
import { count, money, pct } from "@/lib/format";
import { Explorer } from "@/components/Explorer";
import { HBars } from "@/components/HBars";
import { DataNotes } from "@/components/DataNotes";

const { boroughs, summary: s, london, source } = prepare(rents as RentsFile);
const map = boroughShapes();

export default function Dashboard() {
  return (
    <main>
      <div className="wrap">
        <p className="kicker">London private rents · {source.period}</p>
        <h1>What a one-bed costs in London</h1>
        <p className="lede">
          The median one-bedroom home in London rents for <b className="num">{money(s.londonMedian)}</b> a month.
          The priciest borough, <b>{joinNames(s.top.names)}</b>, asks <b className="num">{money(s.top.median)}</b>,
          about <b className="num">{s.ratio.toFixed(1)}</b> times the <b className="num">{money(s.bottom.median)}</b> you
          would pay in <b>{joinNames(s.bottom.names)}</b>. <b className="num">{s.aboveLondon}</b> of
          the {s.boroughCount} boroughs sit above the London figure.
        </p>

        <div className="tiles">
          <div className="tile">
            <p className="tile-label">London median, one-bed</p>
            <p className="tile-value">{money(s.londonMedian)}</p>
            <p className="tile-note">per month, from {count(s.londonCount)} recorded rents</p>
          </div>
          <div className="tile">
            <p className="tile-label">Most expensive borough</p>
            <p className="tile-value">{money(s.top.median)}</p>
            <p className="tile-note">{joinNames(s.top.names)}</p>
          </div>
          <div className="tile">
            <p className="tile-label">Cheapest borough</p>
            <p className="tile-value">{money(s.bottom.median)}</p>
            <p className="tile-note">{joinNames(s.bottom.names)}</p>
          </div>
          <div className="tile">
            <p className="tile-label">Priciest vs cheapest</p>
            <p className="tile-value">{s.ratio.toFixed(1)}×</p>
            <p className="tile-note">a gap of {money(s.spread)} a month</p>
          </div>
        </div>

        <Explorer boroughs={boroughs} map={map} londonMedian={s.londonMedian} />

        <h2 id="beds-heading">London median rent by home size</h2>
        <p className="sub">London-wide monthly rents for every bedroom category, for context on where a one-bed sits.</p>
        <HBars
          ariaLabel="London median monthly rent by bedroom category"
          rows={london
            .filter((r) => r.median != null)
            .map((r) => ({
              key: r.name,
              label: r.name,
              value: r.median!,
              muted: r.name !== "One Bedroom",
              tip: {
                title: r.name,
                lines: [
                  `Median ${money(r.median!)} a month`,
                  `Middle half ${money(r.lowerQuartile ?? r.median!)} to ${money(r.upperQuartile ?? r.median!)}`,
                  `${count(r.count ?? 0)} rents recorded`,
                ],
              },
            }))}
        />

        <h2 id="table-heading">The full numbers</h2>
        <p className="sub">The lower and upper quartiles bound the middle half of recorded one-bed rents in each borough.</p>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Rank</th>
                <th scope="col">Borough</th>
                <th scope="col">Median</th>
                <th scope="col">vs London</th>
                <th scope="col">Lower quartile</th>
                <th scope="col">Upper quartile</th>
                <th scope="col">Mean</th>
                <th scope="col">Rents recorded</th>
              </tr>
            </thead>
            <tbody>
              {boroughs.map((b) => (
                <tr key={b.name}>
                  <td>{b.rank}</td>
                  <th scope="row" style={{ textAlign: "left", fontWeight: 400, color: "inherit", fontSize: "inherit" }}>{b.name}</th>
                  <td>{money(b.median)}</td>
                  <td>{pct(b.vsLondonPct)}</td>
                  <td>{money(b.lq)}</td>
                  <td>{money(b.uq)}</td>
                  <td>{money(b.mean)}</td>
                  <td>{count(b.count)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <DataNotes source={source} />
      </div>
    </main>
  );
}
