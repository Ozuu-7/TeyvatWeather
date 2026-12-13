# Teyvat Weather

Your real local weather, mapped to Teyvat's seven elements, nations, and living skies using live Open-Meteo data.

- **Repository**: https://github.com/Ozuu-7/TeyvatWeather
- **Wayfinder Static Snapshot Feed**: `https://ozuu-7.github.io/TeyvatWeather/snapshot.json` (served from the orphan `data` branch — zero live API calls from visitors)

---

## Screenshots

| Hydro · Fontaine (Daylight) | Pyro · Natlan (Daylight) |
|---|---|
| ![Teyvat Weather showing Hydro and Fontaine with live daylight rain and Vaporize reaction](docs/screenshots/main-hydro-fontaine.png) | ![Teyvat Weather showing Pyro and Natlan with live hot weather and Pyro Swirl reaction](docs/screenshots/main-pyro-natlan.png) |

| Cryo · Snezhnaya (Night Observatory) | Module A · Wayfinder (180 Global Cities) |
|---|---|
| ![Teyvat Weather showing Cryo and Snezhnaya in Night Observatory mode with Zapolyarny Palace](docs/screenshots/main-cryo-snezhnaya.png) | ![Wayfinder showing live city cards filtered by Teyvat element with zero visitor API calls](docs/screenshots/wayfinder-desktop.png) |

| Module B · Skyguessr (Daily & Endless) | Mobile · Skyguessr (`390×844`) |
|---|---|
| ![Skyguessr mystery sky game showing glowing elemental glyphs, unlocked clues, and Haversine compass bearings](docs/screenshots/skyguessr-desktop.png) | ![Mobile view of Skyguessr mystery sky and elemental guess strip](docs/screenshots/skyguessr-mobile.png) |

| Mobile · Wayfinder (`390×844`) | Mobile · Live Sky (`390×844`) |
|---|---|
| ![Mobile view of Wayfinder element pills and city cards](docs/screenshots/wayfinder-mobile.png) | ![Mobile view of Teyvat Weather live Hydro sky](docs/screenshots/main-mobile.png) |

---

## Features

- **Live Weather Observatory**: Reads your local sky (opt-in browser geolocation or debounced city search via `⌘K`) and maps conditions deterministically to one of Teyvat's seven elements and elemental reactions (*Vaporize, Frozen, Electro-Charged, Bloom, Melt, Swirl, Crystallize*, etc.) using the transparent scoring engine in [MAPPING.md](MAPPING.md).
- **Living Three.js Weather Layer & Real Solar Lighting**: Renders real-time GPU rain streaks, snowfall, drifting mist, twinkling night stars, accurate synodic moon phase disc, and solar day/twilight/night color grading over all seven nations' landscapes (with automatic `prefers-reduced-motion` fallback).
- **Module A — Wayfinder (Zero Visitor API Calls)**: Browse **180 curated GeoNames cities** across all 6 inhabited continents and extreme climates, filtered by live element with real-time counts, instant **Shuffle** (zero network calls), closest-match fallback when an element has no exact matches, and a **Hyperspace Fast-Travel Tunnel** into any city's live sky.
- **Module B — Skyguessr (Daily + Endless · Zero Visitor API Calls)**: Wordle/Worldle-style weather guessing game where you identify a mystery city from its Teyvat sky in **7 elemental guesses** (`Hydro → Anemo → Geo → Electro → Dendro → Pyro → Cryo`). Each wrong guess logs Haversine distance + 8-way compass bearing and unlocks the next clue in an escalating 7-step ladder. Includes a **366-puzzle historical Daily bank** (global `00:00 UTC` rollover), **Endless Mode** (historical bank or live Wayfinder snapshot), spoiler-free clipboard share grid, local streaks & stats, and a first-time tutorial.

---

## City List, Snapshot Pipeline & Open-Meteo API Budget

### Curated 180-City Index (`data/cities.json`)
- Sourced from **GeoNames** (CC BY 4.0) across **Europe (36)**, **Asia (46)**, **North America (32)**, **South America (24)**, **Africa (24)**, and **Oceania (18)**.
- Intentionally includes meteorological extremes (*Yakutsk, Longyearbyen, Reykjavík, Ushuaia, Cherrapunji, Bergen, Quibdó, Cairo, Dubai, Kuwait City, Wellington, Punta Arenas, Lima, Singapore*) so every element appears reliably year-round.
- To add or edit cities, update [data/cities.json](data/cities.json) with `{ id, name, country, countryCode, continent, lat, lon, timezone, population, climateZone, primaryLanguage }` and re-run `npm run snapshot`.

### Scheduled Snapshot Job & Free-Tier Budget
Wayfinder never calls Open-Meteo from a visitor's browser. Instead, [.github/workflows/wayfinder-snapshot.yml](.github/workflows/wayfinder-snapshot.yml) runs `scripts/build-snapshot.mjs` every **3 hours** (`cron: '12 */3 * * *'`), fetches **exactly 10 current variables** (`forecast_days=1`, keeping Open-Meteo's call weight multiplier at `1.0×` per city), runs the shared `weatherMapper.ts` engine, and force-pushes only `snapshot.json` to an orphan **`data`** branch without touching `main` (preventing unnecessary site rebuilds).

| Metric | Teyvat Weather Usage | Open-Meteo Free Limit | % of Free Limit |
|---|---:|---:|---:|
| **Weighted calls per run** (`180` cities × `10` vars × `1` day) | `180` calls (`2` bulk HTTP requests) | `600` / minute | `30.0%` |
| **Hourly peak** | `180` calls / hour | `5,000` / hour | `3.6%` |
| **Daily total** (`8` runs / day, every 3h) | **`1,440` calls / day** | `10,000` / day | **`14.4%`** |
| **Monthly total** (`30` days) | **`43,200` calls / month** | `300,000` / month | **`14.4%`** |
| **Visitor browser calls (Wayfinder)** | **`0` calls** | — | **`0%`** |

- **Failure Resilience**: Retries with exponential backoff (`2s → 6s → 15s`) on HTTP 429/5xx or network errors; if all retries fail, the last-good `snapshot.json` is preserved untouched. On the client, `snapshotService.ts` caches the last successful snapshot in `localStorage`.
- **60-Day Inactivity Keepalive**: [.github/workflows/keepalive.yml](.github/workflows/keepalive.yml) runs monthly to prevent GitHub from auto-disabling scheduled workflows on quiet public repositories.
- **Plan B (Cloudflare Worker + Cron + KV)**: Fully documented with verified free-tier limits in [docs/CLOUDFLARE_PLAN_B.md](docs/CLOUDFLARE_PLAN_B.md).

---

## Skyguessr Daily Puzzle Bank & Hint Ladder

### Pre-Generated 366-Day Historical Bank (`public/data/puzzles.json`)
- Generated once offline by [scripts/build-puzzles.mjs](scripts/build-puzzles.mjs) (`npm run puzzles`) using the **Open-Meteo Historical Forecast API** (`CC BY 4.0`) across 3 contrasting 14-day seasonal windows (`2025-01-10..23`, `2025-05-05..18`, `2025-08-05..18`) with **10 hourly variables** (`weight = 1.0×` per city → **540 total weighted calls**, or `5.4%` of a single day's free quota).
- Balanced across all **7 elements** (`50–53` puzzles each), all **6 continents** (`57–63` each), and **3 population difficulty tiers** (`122` each: Standard / Traveler / Archivist), avoiding city repeats within 35+ days and preventing back-to-back countries.
- **Daily Rollover (`00:00 UTC`)**: Every player worldwide gets the exact same Daily Puzzle keyed to `YYYY-MM-DD` in strict UTC, with a live countdown timer to the next rollover. Local progress, streaks, and 1–7 guess distributions persist only in `localStorage`.
- **Endless Mode**: Draws unlimited unseen rounds from either the 366-puzzle historical bank or the static Wayfinder `snapshot.json` with **0 live weather API calls**.

### Escalating 7-Step Hint Ladder (Tunable in `src/modules/skyguessr/skyguessrEngine.ts`)
1. **Start (Guess 1)**: Mystery Teyvat sky scene only (element, nation backdrop, clouds, rain/snow, day/night light, reaction — zero coordinates or city name)
2. **After Guess 1 (Hydro)**: Temperature, apparent temperature, relative humidity & wind speed
3. **After Guess 2 (Anemo)**: Local clock time, daylight/night phase, Hemisphere & latitude band
4. **After Guess 3 (Geo)**: Continent
5. **After Guess 4 (Electro)**: Climate zone & population bracket
6. **After Guess 5 (Dendro)**: Primary language & ISO territory code
7. **After Guess 6 (Pyro — Final Clue)**: First letter of the city, exact letter count & full country name

To tune hint order, distance tiers, or regenerate puzzles for a new year, edit `buildHintLadder` in [src/modules/skyguessr/skyguessrEngine.ts](src/modules/skyguessr/skyguessrEngine.ts) or `WINDOWS` in [scripts/build-puzzles.mjs](scripts/build-puzzles.mjs), then run `node scripts/verify-skyguessr.mjs` to re-run the 10-day fairness and anti-leakage audit.

---

## Quick Start

```bash
npm install
npm run dev       # Local dev server
npm run snapshot  # Refresh local public/data/snapshot.json (180 weighted calls)
npm run puzzles   # Regenerate 366 historical Skyguessr puzzles (540 weighted calls)
npm run typecheck # TypeScript verification
npm run build     # Host-agnostic static build -> dist/
```

Configure `VITE_BASE_PATH` or `VITE_SNAPSHOT_URL` via `.env` (see [.env.example](.env.example)).

---

## Legal & Attribution

**Teyvat Weather** is a **non-commercial, unofficial fan project** (no ads, no accounts, no monetization).

- **Weather Data**: [Weather data by Open-Meteo.com](https://open-meteo.com/) (**CC BY 4.0**). Forecasts and elemental readings are for creative exploration only and are **not** guarantees or emergency safety alerts.
- **City Dataset**: [GeoNames.org](https://www.geonames.org/) (**CC BY 4.0**).
- **Game IP**: *Genshin Impact*, Teyvat, the Seven Elements, and official regional concept art are trademarks and copyrights of **HoYoverse / COGNOSPHERE PTE. LTD.** Weather-to-element mappings are an original fan interpretation ([MAPPING.md](MAPPING.md)), not official lore. Full credits in [CREDITS.md](CREDITS.md) and [SOURCES.md](SOURCES.md).
