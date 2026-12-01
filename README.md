# What a One-Bed Costs in London

Median monthly rent for a one-bedroom home in each of London's 33 boroughs, April 2025 to March 2026, from official ONS figures. Mapped, ranked and compared.

It has two views:

- **Dashboard** (`/`): headline figures, a borough lookup linked to the map and ranking, London rents by home size, and the full table.
- **Watch** (`/watch/`): a 45-second animated tour in six chapters, with captions, chapter controls and spoken narration (recorded with ElevenLabs, see below; it can be switched off).

Built with Next.js (static export), TypeScript and d3-geo. The site is plain static files: no server, no API keys.

## Getting started

```bash
npm install
npm run dev        # http://localhost:3000
```

| Command | What it does |
| --- | --- |
| `npm run data` | Reads the ONS spreadsheet in `data/raw/` and writes `src/data/rents.json` |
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

**Vercel** (simplest): import the repo, keep the defaults. Vercel detects Next.js and serves the static export.

**Netlify**: build command `npm run build`, publish directory `out`.

**GitHub Pages**: build with `NEXT_PUBLIC_BASE_PATH=/<repo-name> npm run build` and publish `out/`.

## Caveats on the data

- The sample is purposive (rents that letting agents and landlords chose to share with Valuation Office Agency Rent Officers), so ONS advises against comparing these figures across periods or between areas too strictly.
- They are not comparable with the ONS Price Index of Private Rents.
- Housing Benefit claimants are excluded. Rents are rounded to £1 and counts to 10.
- The City of London figure rests on about 60 rents.

## Sources and licences

- Rents: Office for National Statistics, *Private Rental Market in London: April 2025 to March 2026*. Crown copyright, [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/).
- Borough outlines: see `data/geo/README.md`.
- Code: MIT (see `LICENSE`).
