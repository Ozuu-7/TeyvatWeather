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

| Mobile · Wayfinder (`390×844`) | Mobile · Live Sky (`390×844`) |
|---|---|
| ![Mobile view of Wayfinder element pills and city cards](docs/screenshots/wayfinder-mobile.png) | ![Mobile view of Teyvat Weather live Hydro sky](docs/screenshots/main-mobile.png) |

---

## Features

- **Live Weather Observatory**: Reads your local sky (opt-in browser geolocation or debounced city search via `⌘K`) and maps conditions deterministically to one of Teyvat's seven elements and elemental reactions (*Vaporize, Frozen, Electro-Charged, Bloom, Melt, Swirl, Crystallize*, etc.) using the transparent scoring engine in [MAPPING.md](MAPPING.md).
- **Living Three.js Weather Layer & Real Solar Lighting**: Renders real-time GPU rain streaks, snowfall, drifting mist, twinkling night stars, accurate synodic moon phase disc, and solar day/twilight/night color grading over all seven nations' landscapes (with automatic `prefers-reduced-motion` fallback).
- **Module A — Wayfinder (Zero Visitor API Calls)**: Browse **180 curated GeoNames cities** across all 6 inhabited continents and extreme climates, filtered by live element with real-time counts, instant **Shuffle** (zero network calls), closest-match fallback when an element has no exact matches, and a **Hyperspace Fast-Travel Tunnel** into any city's live sky.
- **Module B — Skyguessr *(Upcoming next milestone)***: Daily & Endless Wordle/Worldle-style weather guessing game built on a static pre-generated historical puzzle bank (zero visitor API calls).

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

## Quick Start

```bash
npm install
npm run dev       # Local dev server
npm run snapshot  # Refresh local public/data/snapshot.json (180 weighted calls)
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
