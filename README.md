# TEYVAT ALMANAC

A real-time weather observatory that turns your actual local sky into a living **Teyvat** element, nation, and shader-driven scene — styled as **"The Traveler's Field Almanac"** (warm dotted archival paper, obsidian night observatory instruments, concentric astrolabe dials, original cross-hatched engravings, and a custom Three.js GLSL sky window).

---

## Features

- **Real-Time Open-Meteo Integration (No API Key)**: Client-only Weather Forecast + Geocoding API calls with 12-minute `localStorage` caching, debounced city search (`⌘K`), browser geolocation opt-in, saved favorite observatories, and graceful offline fallbacks.
- **Deterministic Weather-to-Teyvat Scoring Engine (`MAPPING.md`)**: Maps temperature, apparent temperature, rain/snowfall, humidity, wind speed/gusts, pressure, visibility, cloud cover, and UV index deterministically across all 7 elements (**Hydro, Electro, Cryo, Pyro, Anemo, Dendro, Geo**) and canonical Elemental Reactions (*Frozen, Electro-Charged, Vaporize, Bloom, Melt, Swirl, Crystallize*, etc.).
- **Living Three.js GLSL Sky Window**: Real-time solar elevation lighting (day, twilight, night), accurate synodic moon phase disc + twinkling starfield, volumetric FBM cloud decks driven by real cloud cover & wind, angled rain/snow streaks, Fontaine basin ripples, and layered SVG parallax engravings (with automatic 2D Canvas / `prefers-reduced-motion` fallback).
- **Editorial Almanac Layout**: Ruled hairline telemetry grid, concentric Wind/Solar/Lunar `AstroDial`, Plain-Language Sky Log (screen-reader friendly), 7-Day Live Open-Meteo Preview, Metric/Imperial (`°C / °F`) toggle, and a live Design System Style Tile (`#/style-tile`).

---

## Quick Start

```bash
npm install
npm run dev       # Local development server
npm run typecheck # TypeScript verification
npm run build     # Host-agnostic static build -> dist/
npm run preview   # Preview production build
```

Configure `VITE_BASE_PATH` or `VITE_ASSET_BASE_URL` via `.env` (see `.env.example`) for any static host or CDN.

---

## Legal & Attribution

**TEYVAT ALMANAC** is a **non-commercial, unofficial fan project**.

- **Weather Data**: Provided by [Open-Meteo.com](https://open-meteo.com/) under **CC BY 4.0**. Forecasts and elemental interpretations are for creative exploration only and are **not** official forecasts or emergency safety alerts.
- **Game IP**: *Genshin Impact*, Teyvat, the Seven Elements, and canonical lore are trademarks and copyrights of **HoYoverse / COGNOSPHERE PTE. LTD.** The weather-to-element mapping is a fan-made interpretation documented in [MAPPING.md](MAPPING.md) and not official lore.
- Full source, font, and library licenses are listed in [CREDITS.md](CREDITS.md) and [SOURCES.md](SOURCES.md).
