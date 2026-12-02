import type { RentsFile } from "@/lib/types";

export function DataNotes({ source }: { source: RentsFile["source"] }) {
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
      </ul>
    </details>
  );
}
