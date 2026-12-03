# What a One-Bed Costs in London

Median monthly rent for a one-bedroom home in each of London's 33 boroughs, April 2025 to March 2026, from official ONS figures. Mapped, ranked and compared.

**Live site: [prop-report.vercel.app](https://prop-report.vercel.app/)** · [Watch the 45-second tour](https://prop-report.vercel.app/watch/)

**The finding:** a one-bed in Kensington and Chelsea costs a median £2,578 a month, about 2.1 times the £1,250 in Havering, Bexley and Croydon. Only 14 of 33 boroughs sit above the London median of £1,600.

![The dashboard: headline figures and the summary of London one-bed rents](docs/screenshots/dashboard.png)

It has two views:

- **Dashboard** (`/`): headline figures, a borough lookup linked to the map and ranking, London rents by home size, and the full table. A switch shows any home size, from a room to four or more bedrooms, and a second switch shows rent, **rent as a share of local pay** (the median gross pay of full-time employees living in each borough, from the ONS Annual Survey of Hours and Earnings) or **commute**: public-transport time from each borough to Bank, Canary Wharf, King's Cross or Westminster, with a chart of rent against travel time that marks the good-value boroughs (none is both cheaper and quicker). Every choice is kept in the address (`?size=two-bed&view=commute&hub=bank`) so links open the same view.
- **Watch** (`/watch/`): a 45-second animated tour in six chapters, with captions, chapter controls and spoken narration (recorded with ElevenLabs, see below; it can be switched off).

| Borough lookup, linked to the map (dark mode) | The Watch view |
| --- | --- |
| ![Borough lookup card for Hackney beside the shaded borough map, in dark mode](docs/screenshots/lookup-dark.png) | ![Watch view chapter comparing the priciest and cheapest boroughs, with a bracket showing the £1,328 monthly gap](docs/screenshots/watch.png) |

Built with Next.js (static export), TypeScript and d3-geo. The site is plain static files: no server, no API keys.

## How it's built

- **The data is checked, not trusted.** A build script reads the ONS spreadsheet directly and stops the build if a borough is missing, a median is suppressed or quartiles are out of order. Unit tests pin the published figures, so a bad update can't slip through.
- **Everything is worked out at build time.** Rankings, the priciest-to-cheapest gap, even the map's SVG paths are computed once during the build. The browser gets finished numbers and ready-made shapes, and no charting or mapping library.
- **Charts that stay readable.** Bar charts are plain HTML rather than SVG, so labels never get clipped on a phone. Every chart has a tooltip, keyboard access and a text description for screen readers. It works in light and dark mode and respects "reduce motion".
- **Narration kept in step with the animation.** The Watch view's captions come from one module that both the page and the recording script use, so the words on screen and the words spoken can't drift. ElevenLabs returns a timestamp for every character; the player uses them to time each animation and caption to the voice. Amounts are sent as "1,600 pounds" (so no voice says dollars) and the timings are mapped back onto the "£1,600" shown on screen. If a data update changes a caption, a test fails until the audio is re-recorded.
- **A share card drawn from the data.** The social preview image (`/og.png`) is rendered at build time from the same figures and map.

## Getting started

```bash
npm install
npm run dev        # http://localhost:3000
```

| Command | What it does |
| --- | --- |
| `npm run data` | Reads the ONS rent spreadsheet in `data/raw/` and the ASHE earnings tables in `data/raw/earnings/`, and writes `src/data/rents.json` and `src/data/earnings.json` |
| `npm run geo -- <file>` | Rebuilds the borough outlines from the ONS boundaries GeoJSON |
| `npm run commute` | Asks the TfL Journey Planner for the time from each borough to each hub and writes `src/data/commute.json` (needs `TFL_APP_KEY` in `.env.local`) |
| `npm run points` | Works out each borough's start point for commute times from the outlines, writing `data/geo/borough-points.json` |
| `npm run narration` | Records the Watch view's narration with ElevenLabs (needs `.env.local`) |
| `npm test` | Unit tests for the calculations, plus checks against the published figures |
| `npm run build` | Runs `data`, then builds the static site into `out/` |
| `npm run lint` / `npm run typecheck` | ESLint and TypeScript |

## How the data flows

```
data/raw/*.xlsx ──► scripts/build-data.ts ──► src/data/rents.json ──► src/lib/stats.ts ──► pages
data/geo/london-boroughs.json ──► src/lib/geo.ts (SVG paths, at build time) ─────────────┘
```

- `scripts/build-data.ts` reads worksheet 1 (London by bedroom count) and worksheet 2 (each borough), keeps the one-bedroom rows, and **fails the build** if anything looks wrong: a missing borough, a suppressed median or quartiles out of order.
- `src/lib/stats.ts` ranks boroughs, works out the difference from London and the priciest-to-cheapest gap. Everything is computed at build time, so the browser gets finished numbers.
- `src/lib/geo.ts` projects the borough outlines into SVG paths at build time, so no mapping library ships to the browser.

## Updating to a newer release

ONS publishes this ad hoc table roughly every quarter.

1. Download the new spreadsheet from the ONS ad hoc releases page and put it in `data/raw/` (the newest `.xlsx` is used).
2. Update `source.url` in `scripts/build-data.ts` if the page address changed.
3. Run `npm run data && npm test`. The tests in "the published ONS figures" pin the current numbers on purpose, so update them to match the new release after checking the spreadsheet.
4. Commit and push. CI rebuilds the site.

## Narration (ElevenLabs)

The Watch view plays narration recorded once with ElevenLabs and saved in the repo, so every visitor hears the same voice and no key reaches the browser.

1. Copy `.env.example` to `.env.local` and fill in your ElevenLabs API key and a voice ID (pick a British voice in the ElevenLabs Voice Library, add it to your voices, then copy its ID).
2. Run `npm run narration`. It sends each chapter's caption text to ElevenLabs, saves the audio to `public/narration/` and the timings to `src/data/narration.json`.
3. Commit both and push.

Only chapters whose text, voice or model changed are recorded again (`npm run narration -- --force` re-records all). If the captions change after a data update and the audio isn't re-recorded, the test suite fails and, until it is, those chapters fall back to the browser's own voice. With no recording at all, the browser voice is used throughout.

## Deploying

**Vercel** (simplest): import the repo, keep the defaults. Vercel detects Next.js and serves the static export, and supplies the site's address for the share card.

**Netlify**: build command `npm run build`, publish directory `out`.

**GitHub Pages**: build with `NEXT_PUBLIC_BASE_PATH=/<repo-name> npm run build` and publish `out/`.

On hosts other than Vercel, set `NEXT_PUBLIC_SITE_URL` (for example `https://example.com`) so share links point at the right preview image.

## Caveats on the data

- The sample is purposive (rents that letting agents and landlords chose to share with Valuation Office Agency Rent Officers), so ONS advises against comparing these figures across periods or between areas too strictly.
- They are not comparable with the ONS Price Index of Private Rents.
- Housing Benefit claimants are excluded. Rents are rounded to £1 and counts to 10.
- The City of London figure rests on about 60 rents.

## Sources and licences

- Journey times: Transport for London Journey Planner API. Powered by TfL Open Data. Contains OS data © Crown copyright and database rights.
- Pay: Office for National Statistics, *Earnings and hours worked, place of residence by local authority: ASHE Table 8*, 2025 revised. Open Government Licence v3.0.
- Rents: Office for National Statistics, *Private Rental Market in London: April 2025 to March 2026*. Crown copyright, [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/).
- Borough outlines: Office for National Statistics, *Local Authority Districts (December 2025) Boundaries UK BSC*. Contains OS data © Crown copyright and database right 2025. Open Government Licence v3.0. See `data/geo/README.md`.
- Fonts: JetBrains Mono, SIL Open Font License.
- Code: MIT (see `LICENSE`).
