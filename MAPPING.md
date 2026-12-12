# TEYVAT ALMANAC — Weather-to-Teyvat Deterministic Mapping Engine

> **Disclaimer**: This mapping between real meteorological conditions and the Seven Elements / Nations of Teyvat is an **original, fan-made creative interpretation** for *Teyvat Almanac*. It is **not** official HoYoverse canon, and live forecasts are **not** official weather safety warnings.

---

## 1. Design Principles

1. **Deterministic & Transparent**: Identical Open-Meteo weather inputs always yield the exact same dominant Element, secondary Element (if any), and Elemental Reaction. No random rolls.
2. **All Seven Elements Reachable in Real Weather**: Every element has distinct, real-world meteorological conditions where it cleanly wins without requiring extreme edge cases:
   - **Hydro (Fontaine)** — Rain, showers, drizzle, or very high moisture with overcast skies.
   - **Electro (Inazuma)** — Thunderstorms (WMO 95/96/99), lightning risk, sharp barometric drop with convective cloud cover.
   - **Cryo (Snezhnaya)** — Snowfall, sleet, freezing rain, frost, or sub-freezing / near-freezing temperatures (`<= 3°C`).
   - **Pyro (Natlan)** — Heat, high apparent temperature (`>= 27°C`), high UV index (`>= 7`), or bright dry warmth.
   - **Anemo (Mondstadt)** — Strong sustained winds (`>= 26 km/h`) or high gusts (`>= 42 km/h`), brisk breezy open skies.
   - **Dendro (Sumeru)** — Mild, humid, verdant conditions (`13–26°C`, humidity `>= 62%`, gentle light/mist/dew without heavy storming).
   - **Geo (Liyue)** — Calm, dry, stable high-pressure skies (low precipitation, low humidity `< 58%`, light wind `< 22 km/h`, or hazy/dusty visibility).

---

## 2. Scoring Formula (0–100+ Points Per Element)

Each of the 7 elements starts at `0` points and accumulates deterministic weights from the current Open-Meteo observation:

### A. Hydro · Fontaine
- Active rain/drizzle WMO code (`51–55, 61–65, 80–82`): **+68**
- Active precipitation (`rain > 0` or `showers > 0` or `precipitation > 0.1 mm` while `temp > 1°C`): **+22** (+ up to **+20** scaled by mm/h)
- High humidity (`>= 80%`) with heavy cloud cover (`>= 75%`) and `temp > 3°C`: **+28**
- Fog/mist (`WMO 45, 48`) with `temp > 4°C`: **+22**

### B. Electro · Inazuma
- Active thunderstorm WMO code (`95, 96, 99`): **+95**
- Heavy convective rain (`precipitation >= 4 mm`) + strong gusts (`>= 35 km/h`): **+34**
- Low surface pressure (`<= 1002 hPa`) + overcast (`>= 80%`) + humid (`>= 70%`): **+24**

### C. Cryo · Snezhnaya
- Active snow / freezing precipitation WMO code (`56, 57, 66, 67, 71–77, 85, 86`): **+85**
- `snowfall > 0`: **+35**
- Freezing temperature (`temp <= 0°C` or `apparentTemp <= -1°C`): **+65**
- Crisp frost chill (`temp <= 4°C`): **+44**
- Cold (`temp <= 8°C`): **+20**

### D. Pyro · Natlan
- Hot temperature (`temp >= 30°C` or `apparentTemp >= 32°C`): **+72**
- Warm heat (`temp >= 26°C` or `apparentTemp >= 27°C`): **+48**
- High UV Index (`uvIndex >= 7.5`): **+30** · Moderate-high UV (`uvIndex >= 5.5`): **+16**
- Clear sunny warmth (`WMO 0–1`, `temp >= 22°C`, `cloudCover <= 30%`, `isDay`): **+28**

### E. Anemo · Mondstadt
- Gale / very strong wind (`windSpeed >= 36 km/h` or `windGusts >= 55 km/h`): **+76**
- Strong breeze (`windSpeed >= 24 km/h` or `windGusts >= 38 km/h`): **+52**
- Crisp breezy weather (`windSpeed >= 16 km/h`, `precipitation == 0`): **+28**
- Partly cloudy open skies (`WMO 1–2`, `temp 10–24°C`, `windSpeed >= 12 km/h`): **+18**

### F. Dendro · Sumeru
- Mild verdant temperature band (`13°C <= temp <= 26°C`): **+26**
- Humid lush air (`humidity >= 62%` and `humidity <= 88%`): **+30**
- Soft clouds / dappled sun (`WMO 1–3`, `cloudCover 25–80%`, `precipitation < 0.5 mm`): **+20**
- Gentle mist / morning dew (`visibility < 9000 m`, `temp >= 12°C`, `windSpeed < 18 km/h`): **+16**

### G. Geo · Liyue
- Calm, dry, stable baseline (`precipitation == 0`, `humidity <= 58%`, `windSpeed < 20 km/h`): **+46**
- High barometric stability (`surfacePressure >= 1018 hPa`): **+18**
- Clear / crisp desert-or-mountain air (`humidity <= 42%`, `temp 6–25°C`): **+24**
- Dry haze / dust / low visibility without rain (`visibility < 8000 m`, `humidity < 55%`): **+22**

**Tie-Breaking Order**: `Electro > Cryo > Hydro > Pyro > Anemo > Dendro > Geo` (active storm phenomena win over calm baselines).

---

## 3. Secondary Element & Elemental Reactions

A **Secondary Element** triggers when the runner-up element scores **>= 28 points** (or **>= 45%** of the dominant score). Pairings map deterministically to canonical Genshin Impact Elemental Reactions:

| Primary + Secondary Pair | Elemental Reaction | Real-World Meteorological Meaning |
|---|---|---|
| Hydro + Cryo | **Frozen** | Freezing rain, sleet, or chilly wet air near 0°C |
| Hydro + Electro | **Electro-Charged** | Active thunderstorm accompanied by driving rain |
| Hydro + Pyro | **Vaporize** | Warm rain, humid tropical heat, or sun-shower steam |
| Hydro + Dendro | **Bloom** | Warm soaking moisture over lush mild conditions |
| Pyro + Cryo | **Melt** | Bright high-UV sun over snowpack or sharp thaw |
| Pyro + Electro | **Overloaded** | Hot dry-lightning squall or intense summer storm |
| Pyro + Dendro | **Burning** | Muggy, scorching heat wave with intense sunlight |
| Electro + Cryo | **Superconduct** | Thundersnow or biting electrified winter front |
| Electro + Dendro | **Quicken** | Humid temperate air crackling with approaching thunder |
| Anemo + (Hydro/Pyro/Cryo/Electro) | **Swirl** | Wind-driven rain, snow, heat, or storm squalls |
| Geo + (Hydro/Pyro/Cryo/Electro) | **Crystallize** | Crisp high-pressure front meeting elemental weather |
| Anemo + Dendro / Geo | **Clear Convergence** | High-altitude mountain draft (no canonical combat reaction) |

---

## 4. Astronomical Day/Night & Moon Phase

- **Solar Elevation (`-1.0` midnight → `0.0` horizon → `+1.0` solar noon)**: Computed directly from the location's Open-Meteo `daily.sunrise[0]`, `daily.sunset[0]`, and local `current.time`. Drives real-time dawn, day, golden-hour, twilight, and night palettes automatically.
- **Moon Phase (`0.0` New Moon → `0.5` Full Moon → `1.0` New Moon)**: Computed deterministically via synodic month epoch (`29.53058867 days` from J2000 reference new moon `2000-01-06T18:14:00Z`), displaying accurate phase name, illumination %, and procedural shader moon crescent/gibbous disc.
