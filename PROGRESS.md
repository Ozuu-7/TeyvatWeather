# TEYVAT WEATHER — Progress Ledger

| Phase | Status | Notes |
|---|---|---|
| **Core Observatory (All 7 Nations + Local WebP Art + Live WebGL Shader)** | **DONE** | Live Open-Meteo forecast & geocoding, deterministic 7-element + reaction engine, day/twilight/night solar grading, Astro-Wind Compass, clean 2-tab layout, Genshin Primogem-Astrolabe favicon & emblem. |
| **Extension Step 1 — Plan, API Budget & Project Rename (`Teyvat Weather`)** | **DONE** | Renamed every title, nav, meta/OG tag, manifest, package name, storage key, footer, and doc to **Teyvat Weather**. |
| **Extension Step 2 — Module A: WAYFINDER** | **DONE** | 180 GeoNames cities, bulk `snapshot.json` job (180 weighted calls/run = 14.4% daily tier) + 3h cron to orphan `data` branch + keepalive, Cloudflare Plan B doc, Wayfinder UI with live counts, zero-network Shuffle, closest-match fallback, Hyperspace Fast-Travel tunnel, and GitHub showcase in Credits. Verified **0 visitor Open-Meteo calls**. |
| **Extension Step 3 — Module B: SKYGUESSR (Daily + Endless)** | **DONE** | Pre-generated **366 balanced historical puzzles** (`public/data/puzzles.json`, 540 weighted archive calls = 5.4% of 1 day), 7 elemental guesses, Haversine distance + 8-way compass bearings, 7-step escalating hint ladder, diacritic-safe autocomplete over 180 cities, `00:00 UTC` daily rollover + countdown, Endless mode (Historical Bank + Wayfinder Snapshot), spoiler-free clipboard share grid, local streaks & stats, first-time tutorial, 10-puzzle fairness audit passed, and **0 visitor Open-Meteo calls** verified. |
