import type { CommuteFile, EarningsFile, RentsFile } from "@/lib/types";

export function DataNotes({ source, earnings, commute }: { source: RentsFile["source"]; earnings?: EarningsFile["source"]; commute?: CommuteFile["source"] }) {
  return (
    <details className="notes" id="notes">
      <summary>About this data</summary>
      <ul>
        <li>
          Source: {source.publisher}, <a href={source.url} rel="noopener noreferrer">“{source.title}”</a>, an ad hoc
          release. The same data feeds the Greater London Authority&apos;s London Rents Map.
        </li>
        <li>
          Rents are collected by Valuation Office Agency Rent Officers from letting agents and landlords willing to
          share them. The sample is purposive, so ONS advises against comparing these figures across time periods or
          between areas too strictly.
        </li>
        <li>These figures are not comparable with the ONS Price Index of Private Rents, which uses a different method on the same underlying data.</li>
        <li>Home sizes follow ONS: a room is a room in a shared home; a studio is a self-contained home with one main room; one- to four-bed and larger homes include flats, maisonettes, houses and bungalows. Housing Benefit claimants are excluded.</li>
        <li>Where ONS recorded too few rents for a borough and home size, it publishes no figure, or a median without quartiles. Figures resting on fewer than 100 rents are marked with an asterisk.</li>
        <li>Rents are rounded to the nearest £1 and counts to the nearest 10. The median is the middle recorded rent: half of rents are higher and half lower.</li>
        <li>Borough outlines are simplified for display.</li>
        {earnings && (
          <>
            <li>
              Pay: {earnings.publisher}, <a href={earnings.url} rel="noopener noreferrer">“{earnings.title}”</a>,{" "}
              {earnings.edition} edition: median gross weekly pay of full-time employees by where they live, for the pay
              period that includes 30 April 2025, turned into monthly pay (× 52 ÷ 12).
            </li>
            <li>
              Share of pay divides each median rent by that monthly pay. It compares the medians of two different groups
              (renters and all full-time employees), assumes a single earner, and uses gross pay, so the share of
              take-home pay is higher. The pay survey is from April 2025; the rents cover April 2025 to March 2026. Spending
              more than 30% of pay on rent is a common, informal benchmark for unaffordable housing, not an official ONS
              threshold.
            </li>
            <li>ONS does not publish a pay figure for the City of London, where too few employees live to estimate it reliably.</li>
          </>
        )}
        {commute && (
          <>
            <li>
              Journey times: {commute.publisher}, <a href={commute.url} rel="noopener noreferrer">{commute.title}</a>.{" "}
              {commute.method} Journeys were planned for {new Date(commute.queriedFor).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}.
            </li>
            <li>
              Each borough starts from one point, the middle of its outline, so times vary across the borough: the edges
              of a large borough can be far quicker or slower. Times are scheduled, not measured, and can change with
              timetables and engineering works.
            </li>
            <li>A borough is good value when no other borough is both cheaper for that home size and quicker to the chosen hub.</li>
            <li>{commute.licence}</li>
          </>
        )}
      </ul>
    </details>
  );
}
