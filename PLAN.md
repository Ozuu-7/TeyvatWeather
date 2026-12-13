# TEYVAT WEATHER — Master Plan, Data Pipeline & Extension Architecture

> **Project Name**: **Teyvat Weather** (renamed from *Teyvat Almanac*)
> **Concept**: Real local weather transformed into a living, shader-driven Teyvat element, nation, and sky scene — now expanding with two zero-visitor-API modules: **Module A (Wayfinder)** and **Module B (Skyguessr)**.

---

## 1. Old Name Audit ("Teyvat Almanac" → "Teyvat Weather")

Every instance of the old name audited and updated:
- `index.html`: `<title>`, `<meta name="description">`, Open Graph & Twitter meta tags, web manifest link.
- `public/manifest.webmanifest`: newly created PWA/site manifest (`Teyvat Weather`).
- `package.json`: `"name": "teyvat-weather"`, `"description"`.
- `src/App.tsx`: brand mark text (`Teyvat Weather`), compact pill navigation (`Weather | Wayfinder | Credits`), footer branding.
- `src/modules/almanac/views/AlmanacView.tsx`: banner notice (`WEATHER NOTICE`), divider (`WEATHER TELEMETRY`), aria labels.
- `src/shared/components/AlmanacArt.tsx`: `StampSeal` default text (`TEYVAT WEATHER · LIVE SKY`).
- `src/modules/almanac/services/openMeteo.ts` & `useAlmanacStore.ts`: `localStorage` keys migrated to `teyvat-weather:*` (with graceful one-way read fallback from legacy `teyvat-almanac:*`).
- Docs & Legal: `README.md`, `CREDITS.md`, `MAPPING.md`, `SOURCES.md`, `LICENSE`, `PLAN.md`, `PROGRESS.md`.

---

## 2. Hard Constraint: Zero Visitor Weather API Calls for New Modules

Neither **Wayfinder** nor **Skyguessr** ever calls Open-Meteo from a visitor's browser.
- **Wayfinder** reads a single static `snapshot.json` produced by a scheduled GitHub Actions workflow every 3 hours and published to an orphan `data` branch served by GitHub Pages (with CORS and client `localStorage` caching).
- **Skyguessr (Module B)** will read a pre-generated static `puzzles.json` bank (365+ daily puzzles built via a one-off historical batch script) and the Wayfinder snapshot for Endless mode.
- Clicking a city in Wayfinder fast-travels to the main **Weather** observatory, which uses its existing single-city per-user fetch (cached 12 minutes in `localStorage`).

---

## 3. Open-Meteo Free Tier & API Budget (Verified 2026 Terms)

Open-Meteo non-commercial free tier (CC BY 4.0, no ads, no subscriptions):
- **Limits**: `600` calls/min · `5,000` calls/hour · `10,000` calls/day · `300,000` calls/month.
- **Weight formula**: `Weight = nLocations × max(1, nDays / 14) × max(1, nVariables / 10)`.
- **Our Snapshot Query Design**:
  - **180 curated GeoNames cities** across all 6 inhabited continents and extreme climate zones.
  - **Exactly 10 current variables** (`temperature_2m, relative_humidity_2m, apparent_temperature, is_day, precipitation, rain, snowfall, weather_code, cloud_cover, wind_speed_10m`) and `forecast_days=1` (no hourly/daily bloat) → **Weight = 1.0 per city**.
  - **1 run (every 3 hours)**: `180` weighted calls (`30%` of minutely limit, `3.6%` of hourly limit).
  - **Daily (8 runs/day)**: `1,440` weighted calls (**14.4%** of 10,000/day limit).
  - **Monthly (30 days)**: `43,200` weighted calls (**14.4%** of 300,000/month limit).
- **Host & Scheduling Choice**:
  - **Primary**: GitHub Actions `cron: '0 */3 * * *'` pushing only `snapshot.json` to an orphan `data` branch (served via GitHub Pages). Main branch (`main`) is untouched so main site deployments never re-trigger.
  - **60-Day Inactivity Protection**: Dedicated `.github/workflows/keepalive.yml` runs monthly to prevent GitHub from silently disabling scheduled workflows on quiet public repos.
  - **Plan B (Documented in `docs/CLOUDFLARE_PLAN_B.md`)**: Cloudflare Worker + Cron Trigger + Workers KV (`10 ms` CPU limit/invocation, `50` subrequests/invocation, `1,000` KV writes/day, `100,000` KV reads/day, `5` Cron triggers/account).

---

## 4. Module B (Skyguessr) Implemented 7-Guess Hint Ladder & Bank Budget

- **Static Puzzle Bank (`public/data/puzzles.json`)**: `366` historical puzzles generated via Open-Meteo Historical Forecast API (`3` seasonal 14-day windows × `180` cities × `10` vars = `540` weighted calls total, `5.4%` of one day's free quota).
- **Balance**: `50–53` puzzles per element across all 7 elements, `57–63` per continent, `122` per difficulty tier (`standard`, `traveler`, `archivist`).
- **Rollover**: Strict `00:00 UTC` daily rollover with live countdown; Endless Mode draws from either the 366-puzzle bank or the static Wayfinder snapshot (`0` live visitor API calls).

| Guess # | Element Glyph Lit | Escalating Hint Revealed After Wrong Guess |
|---|---|---|
| **Start (1/7)** | — | Mystery city's live/historical weather rendered as its **Teyvat sky scene** only (+ accessible text description) |
| **After Guess 1** | Hydro | Exact **temperature & relative humidity** (+ distance & compass bearing from guess) |
| **After Guess 2** | Anemo | **Local time of day & Northern/Southern hemisphere** |
| **After Guess 3** | Geo | **Continent** (e.g. South America, Europe, Asia) |
| **After Guess 4** | Electro | **Climate zone & population bracket** (e.g. Subarctic · 250k–1M) |
| **After Guess 5** | Dendro | **Primary language & country silhouette / ISO region cue** |
| **After Guess 6 (Final)** | Pyro | **First letter of the city AND country name** (strong, fair final clue) |
| **Guess 7** | Cryo | Final attempt — reveals answer + spoiler-free 7-glyph proximity grid & share card |

---

## 5. Phased Execution Gate

1. **Rename to "Teyvat Weather"** across entire repo + Web Manifest + Open Graph meta.
2. **Module A — Wayfinder**: 180 GeoNames cities, `scripts/build-snapshot.mjs`, GitHub Actions cron + keepalive, Cloudflare Plan B doc, Wayfinder UI, Hyperspace Fast-Travel Tunnel transition, live real-data verification, failure-fallback test, desktop & mobile screenshots, updated README + Setup Checklist. → **STOP FOR USER REVIEW.**
3. **Module B — Skyguessr (Daily + Endless)**: **DONE** — 366-day historical bank, 7-element guess strip, Haversine distance & 8-way compass bearings, 7-step hint ladder, diacritic-safe autocomplete, Endless mode, spoiler-free share card, local stats/streaks, first-time tutorial, 10-day fairness audit, and Playwright zero-API verification.
