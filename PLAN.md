# TEYVAT ALMANAC — Master Plan, Moodboard & Motion Architecture

> **Working Title**: *TEYVAT ALMANAC* — "The Traveler's Field Almanac"
> **Concept**: Real local weather (Open-Meteo, zero API key, client-only) transformed into a living, shader-driven Teyvat sky, element, nation, elemental reaction, and shareable *Vision of the Day* plate — framed as a tactile printed astronomical field almanac fused with precision telemetry instruments.

---

## 1. Stack Choice & Justification

| Layer | Technology | Rationale |
|---|---|---|
| **Framework & Bundler** | **Vite 6 + React 18 + TypeScript 5.7** | Instant HMR, zero vendor lock-in, pure static host-agnostic `dist/` build, configurable `VITE_ASSET_BASE_URL`, fast code splitting for future modules. |
| **Living Sky Engine** | **Three.js (custom GLSL shaders)** + 2D Canvas/CSS fallback | Full control over Rayleigh/twilight sky gradients, FBM volumetric cloud decks, GPU rain streaks, water-basin caustics, and procedural moon phase discs at 60fps with zero bloat. |
| **Motion & Smooth Scroll** | **GSAP 3 + Lenis** | Shared motion token system (`--ease-editorial`, `--ease-snappy`), crisp clip-path reveals, cylinder carousel physics, and buttery inertial scrolling that respects `prefers-reduced-motion`. |
| **State & Persistence** | **Zustand** + `localStorage` | Lightweight client-only state for weather cache (12 min TTL), saved favorite cities, metric/imperial units, preview overrides, and future module routing — zero backend, zero accounts. |
| **Weather & Geocoding** | **Open-Meteo Forecast & Geocoding APIs** | Free non-commercial CC BY 4.0 API, no API key required, accurate WMO codes, hourly visibility/UV, daily sunrise/sunset, and global city autocomplete. |

---

## 2. Modular Architecture (Built to Grow)

Per Section 8 of the brief, the codebase separates the **Shared Design System & Scene Engine** from **Self-Contained Modules**:

```
src/
├── shared/
│   ├── styles/           # tokens.css (all 7 element palettes, paper/night observatory), almanac.css
│   ├── motion/           # Shared easing curves, durations, clip-path reveal hooks, Lenis provider
│   ├── components/       # PillNav, AstroDial, StampSeal, EngravedPlate, RuledCell, MetricReadout
│   └── scene/            # Reusable SkyWindowCanvas (WebGL GLSL + 2D Canvas reduced-motion fallback)
└── modules/
    ├── almanac/          # Module 1: Real-time Weather-to-Teyvat Almanac (Current Vertical Slice)
    │   ├── engine/       # Deterministic weatherMapper.ts (all 7 elements + reactions + moon phase)
    │   ├── data/         # Verified loreNotes.ts (element/region lore + citations)
    │   ├── services/     # openMeteo.ts (12m localStorage cache, debounced search, geolocation)
    │   ├── components/   # CitySearchDrawer, FontaineEngraving, TelemetryGrid, VisionPlate
    │   └── views/        # AlmanacView, StyleTileView, CreditsView
    ├── atlas/            # Future Module 2 placeholder: Illustrated Paper Atlas of Teyvat
    ├── hilichurl/        # Future Module 3 placeholder: Hilichurl Translator
    └── recap/            # Future Module 4 placeholder: Player Showcase Recap
```

---

## 3. Curated Moodboard (16 References)

1. **User Reference 1 (Insider Agency Editorial Grid)** — Thin hairline-ruled grid dividing telemetry cells, wide display type used solid and outlined as section dividers, fine grain over subtle atmospheric blooms, `↗` links, black label bars, and four-point star `✦`.
2. **User Reference 2 (Bloom Coffee Journal)** — Warm cream dotted paper stock, cross-hatched mountain engraving, stacked folder tabs, circular ink stamps, monospace metadata, handwritten marginalia, and one disciplined hot accent.
3. **User Reference 3 (Studio Regine)** — Pixel-leaning display numerals/accents, generous negative space, ONE living central hero subject (our shader Sky Window), restrained frosted-glass lens overlays, and a compact pill navigation bar.
4. **Uploaded Reference A ("SPACE" Risograph Orbital Poster)** — Speckled newsprint stock, concentric orbital/azimuth arcs (`2ND`, `3RD`, `4TH`), crisp diagonal drafting hairlines, and bold vermilion-and-ink structural rules.
5. **Uploaded Reference B (Retro-Print Dithered OS Window)** — High-contrast 1.5px ink frames, 1-bit stipple/engraved monochrome illustrations, crisp hard offset ink shadows (never blurry SaaS shadows), and dense micro-telemetry metadata.
6. **Uploaded Reference C (Dark Technical Telemetry Panel)** — Warm bone/parchment outer framing wrapping deep obsidian instrument bays for true Night Mode, concentric multi-ring radial dials, and bold tabular numeric telemetry columns.
7. **Igloo Inc (`igloo.inc`)** — Tactile atmospheric shader craft where particle density, depth fog, and light scattering respond organically to camera/pointer motion.
8. **Lusion (`lusion.co`)** — Physical inertia, crisp custom shaders, and restrained post-processing that keeps typography legible over rich WebGL canvases.
9. **Offbrand Studio (`offbrand.studio`)** — Confident asymmetric editorial hierarchy and crisp clip-path panel reveals with zero generic fade-ins.
10. **Synchronized Studio (`synchronized.studio`)** — Split-text typographic choreography and disciplined micro-motion curves reused everywhere.
11. **Josh Puckett (`joshpuckett.me`)** — Ultra-clean tactile micro-interactions on pill selectors, toggles, and focus states.
12. **Joel Califa (`joelcalifa.com`)** — Honest editorial craft, readable long-form cadence, and subtle paper-and-ink warmth.
13. **Jhey Tompkins (`jhey.dev`)** — Clever CSS/3D mechanics for tactile interactive controls like our 3D Cylinder Carousel and Genie Fold geometry.
14. **Lucas Bebber / Codrops Rain & Water Effect** — Layered window-pane raindrop refraction glints and angled rain streaks that feel atmospheric rather than noisy.
15. **19th-Century Astronomical Almanacs (Flammarion & *Nautical Almanac*)** — Solar elevation tables, lunar phase diagrams, barometric stamps, and cross-hatched architectural/landscape plates.
16. **Fontaine Architectural Concept Language (In-Game Palais Mermonia & Aqueducts)** — Stepped stone aqueducts, fluted glass-and-brass conservatory domes, and calm reflecting basins rendered as original line engravings.

---

## 4. Typography System (3 Roles)

- **Display Role**: `Syne` (700/800) for wide architectural Element & Nation titles + `Silkscreen` for crisp pixel-instrument temperature numerals and telemetry badges (echoing Studio Regine & retro instrument panels).
- **Data / Telemetry Role**: `Space Mono` (400/700) for coordinates, wind azimuth, pressure, sunrise/sunset stamps, WMO codes, and Open-Meteo attribution.
- **Editorial Lore Role**: `Newsreader` (optical-size serif, 400/500 italic) for readable Lore Notes and plain-language sky descriptions + `Caveat` used sparingly for handwritten almanac margin notes.

---

## 5. Motion & Effects Plan (1 Consistent Language · 6 Signature Effects)

**Shared Motion Tokens**:
- `--ease-editorial: cubic-bezier(0.22, 1, 0.36, 1)` (panels, clip-path reveals, text splits)
- `--ease-instrument: cubic-bezier(0.16, 1, 0.3, 1)` (dials, tabs, pill selectors)
- `--dur-fast: 180ms` · `--dur-med: 460ms` · `--dur-slow: 820ms`
- All motion gracefully degrades under `prefers-reduced-motion: reduce` (instant opacity fades, static 2D atmospheric canvas).

| # | Signature Effect | Exclusive Job | Milestone |
|---|---|---|---|
| 1 | **Clip-Path Reveal** | Default reveal for text, telemetry cells, lore cards, and drawers | **Milestone 3 (Vertical Slice)** |
| 2 | **Cylinder Carousel** | 7-day *Week of Omens* rotating forecast cylinder (drag/wheel/keyboard) | Milestone 4 |
| 3 | **3D Flythrough** | Camera depth push through the sky when switching elements/regions | Milestone 4 |
| 4 | **Genie Fold** | *Vision of the Day* shareable card folding out of / back into the Element Glyph | Milestone 4 |
| 5 | **Hyperspace "Fast Travel" Tunnel** | City-to-city teleportation warp ONLY when changing location | Milestone 4 |
| 6 | **Particle Disintegration** | Dissolving old atmospheric scene into drifting elemental motes that reform as the new element | Milestone 4 |

---

## 6. Phased Milestones

- **Milestone 1**: Research, Open-Meteo verification, Moodboard, `PLAN.md`, `MAPPING.md` — *Complete*
- **Milestone 2**: Shared Design System Tokens + Live Style Tile (`#/style-tile`) — *Current*
- **Milestone 3 (VERTICAL SLICE — STOP FOR REVIEW)**: Full **Hydro / Fontaine** shader sky window driven by real Open-Meteo data, full Almanac ruled-grid layout, real solar day/night lighting & moon phase, City Search + Geolocation + Favorites, Clip-Path Reveals, Units toggle, 3 visual critique-and-fix passes, and live tests across 3 contrasting real cities.
- **Milestone 4 (SCALE — After Slice Approval)**: All 7 bespoke Element/Nation scenes & engraved landmarks, full Elemental Reactions overlays, 7-day *Week of Omens* Cylinder Carousel, client-side PNG *Vision of the Day* Genie Card, Preview Mode, Fast-Travel Tunnel, Particle Disintegration, and optional WebAudio ambience.
