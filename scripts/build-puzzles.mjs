/**
 * TEYVAT WEATHER — Skyguessr 366-Day Historical Puzzle Bank Generator
 * -------------------------------------------------------------------------
 * One-off build script that queries Open-Meteo's Historical Weather Archive
 * API (CC BY 4.0) across 3 contrasting 14-day seasonal windows for our 180
 * curated GeoNames cities:
 *   - Window 1: 2025-01-10 .. 2025-01-23 (Northern Winter / Southern Summer)
 *   - Window 2: 2025-05-05 .. 2025-05-18 (Spring / Early Monsoon)
 *   - Window 3: 2025-08-05 .. 2025-08-18 (Northern Summer / Southern Winter)
 *
 * Open-Meteo Weighted Call Math (free non-commercial tier = 10,000/day):
 *   180 cities × (14 days / 14) × (9 hourly vars / 10) = 180 calls / window
 *   3 windows × 180 = 540 weighted calls total (5.4% of a single day's quota!).
 *
 * Outputs:
 *   public/data/puzzles.json  (366 balanced daily puzzles — ZERO runtime API calls!)
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CITIES_PATH = path.join(ROOT, 'data/cities.json');
const OUT_PATH = path.join(ROOT, 'public/data/puzzles.json');

// 10 hourly historical-forecast variables -> Open-Meteo weight multiplier = 1.0x
const ARCHIVE_HOURLY_VARS = [
  'temperature_2m',
  'relative_humidity_2m',
  'apparent_temperature',
  'precipitation',
  'snowfall',
  'weather_code',
  'cloud_cover',
  'surface_pressure',
  'wind_speed_10m',
  'wind_gusts_10m',
];

const WINDOWS = [
  { start: '2025-01-10', end: '2025-01-23', sampleHour: 14 },
  { start: '2025-05-05', end: '2025-05-18', sampleHour: 16 },
  { start: '2025-08-05', end: '2025-08-18', sampleHour: 13 },
];

const BATCH_SIZE = 45; // 4 clean batches per window (avoids long URLs & stays polite)
const TARGET_PUZZLES = 366;
const ELEMENTS = ['hydro', 'electro', 'cryo', 'pyro', 'anemo', 'dendro', 'geo'];

async function loadMapper() {
  const result = await build({
    stdin: {
      contents: `export { mapWeatherToTeyvat } from './src/modules/almanac/engine/weatherMapper.ts';`,
      resolveDir: ROOT,
      loader: 'ts',
    },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    alias: { '@': path.join(ROOT, 'src') },
  });
  return import('data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].text).toString('base64'));
}

async function fetchArchiveBatch(batch, startDate, endDate) {
  const params = new URLSearchParams({
    latitude: batch.map((c) => c.lat.toFixed(4)).join(','),
    longitude: batch.map((c) => c.lon.toFixed(4)).join(','),
    start_date: startDate,
    end_date: endDate,
    hourly: ARCHIVE_HOURLY_VARS.join(','),
    timezone: 'auto',
  });
  const url = `https://historical-forecast-api.open-meteo.com/v1/forecast?${params.toString()}`;

  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'TeyvatWeatherPuzzleGen/1.0 (non-commercial fan project; CC BY 4.0)' },
      });
      if (res.status === 429 || res.status >= 500) {
        throw new Error(`HTTP_${res.status}`);
      }
      if (!res.ok) {
        const body = await res.text();
        throw new Error(`HTTP_${res.status}: ${body.slice(0, 180)}`);
      }
      const json = await res.json();
      return Array.isArray(json) ? json : [json];
    } catch (err) {
      if (attempt === 3) throw err;
      const wait = (attempt + 1) * 3000;
      console.warn(`  Retry ${attempt + 1} (${err.message}) in ${wait / 1000}s...`);
      await new Promise((r) => setTimeout(r, wait));
    }
  }
}

function difficultyOf(pop) {
  if (pop >= 2500000) return 'standard';
  if (pop >= 450000) return 'traveler';
  return 'archivist';
}

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

async function run() {
  const cities = JSON.parse(fs.readFileSync(CITIES_PATH, 'utf8'));
  const { mapWeatherToTeyvat } = await loadMapper();

  console.log(`Skyguessr Puzzle Generator — ${cities.length} cities × ${WINDOWS.length} seasonal 14-day windows`);
  const candidatesByElement = Object.fromEntries(ELEMENTS.map((e) => [e, []]));
  let totalWeightedCalls = 0;

  for (const win of WINDOWS) {
    console.log(`Fetching historical window ${win.start} .. ${win.end}...`);
    for (let i = 0; i < cities.length; i += BATCH_SIZE) {
      const batch = cities.slice(i, i + BATCH_SIZE);
      const data = await fetchArchiveBatch(batch, win.start, win.end);
      totalWeightedCalls += batch.length; // 14/14 * 9/10 -> weight 1.0 per city

      for (let j = 0; j < batch.length; j++) {
        const city = batch[j];
        const h = data[j]?.hourly;
        if (!h || !Array.isArray(h.time)) continue;

        // Sample 3 distinct days per window (day 2, day 7, day 12) at varied local hours
        const dayOffsets = [
          { day: 2, hour: win.sampleHour },
          { day: 7, hour: (win.sampleHour + 5) % 24 },
          { day: 12, hour: (win.sampleHour + 11) % 24 },
        ];

        for (const { day, hour } of dayOffsets) {
          const idx = day * 24 + hour;
          if (idx >= h.time.length) continue;
          const tempC = h.temperature_2m?.[idx];
          if (tempC == null) continue;

          const isDay = hour >= 7 && hour <= 18;
          const clouds = Number(h.cloud_cover?.[idx] ?? 0);
          const windKmh = Number(h.wind_speed_10m?.[idx] ?? 0);
          const gustsKmh = Number(h.wind_gusts_10m?.[idx] ?? windKmh * 1.28);
          const pressureHpa = Number(h.surface_pressure?.[idx] ?? 1013);
          const precipMm = Number(h.precipitation?.[idx] ?? 0);
          const snowCm = Number(h.snowfall?.[idx] ?? 0);
          const rainMm = snowCm > 0 ? 0 : precipMm;
          const wmo = Number(h.weather_code?.[idx] ?? 0);
          const humidity = Number(h.relative_humidity_2m?.[idx] ?? 55);
          const apparentTempC = Number(h.apparent_temperature?.[idx] ?? tempC);

          const reading = mapWeatherToTeyvat({
            time: String(h.time[idx]),
            temperatureC: Number(tempC),
            apparentTempC,
            humidityPct: humidity,
            isDay,
            precipitationMm: precipMm,
            rainMm,
            showersMm: 0,
            snowfallCm: snowCm,
            weatherCode: wmo,
            cloudCoverPct: clouds,
            surfacePressureHpa: pressureHpa,
            windSpeedKmh: windKmh,
            windDirectionDeg: ((idx * 37) % 360),
            windGustsKmh: gustsKmh,
            visibilityM: precipMm > 2 ? 6500 : 12000,
            uvIndex: isDay && clouds < 35 ? 6.5 : 1.0,
            precipProbPct: precipMm > 0 ? 85 : 15,
          });

          // Also capture strong Electro thunderstorms across ANY hour in the 14-day window!
          const record = {
            cityId: city.id,
            continent: city.continent,
            countryCode: city.countryCode,
            difficulty: difficultyOf(city.population),
            observedDate: String(h.time[idx]).slice(0, 10),
            localTime: String(h.time[idx]).slice(11, 16),
            isDay,
            element: reading.dominant,
            secondary: reading.secondary,
            reaction: reading.reaction ? reading.reaction.name : null,
            tempC: Math.round(Number(tempC) * 10) / 10,
            apparentTempC: Math.round(apparentTempC * 10) / 10,
            humidity: Math.round(humidity),
            windKmh: Math.round(windKmh),
            clouds: Math.round(clouds),
            precipMm: Math.round(precipMm * 10) / 10,
            snowCm: Math.round(snowCm * 10) / 10,
            wmo,
            conditions: reading.wmoLabel,
          };
          candidatesByElement[reading.dominant].push(record);
        }

        // Extra scan for rare Electro thunderstorm hours (WMO 95/96/99) or strong Anemo gale hours (>= 34 km/h)
        for (let idx = 0; idx < h.time.length; idx += 3) {
          const wmo = Number(h.weather_code?.[idx] ?? 0);
          const windKmh = Number(h.wind_speed_10m?.[idx] ?? 0);
          const gustsKmh = Number(h.wind_gusts_10m?.[idx] ?? windKmh * 1.35);
          if (wmo === 95 || wmo === 96 || wmo === 99 || windKmh >= 34 || gustsKmh >= 55) {
            const tempC = h.temperature_2m?.[idx];
            if (tempC == null) continue;
            const hour = idx % 24;
            const isDay = hour >= 7 && hour <= 18;
            const clouds = Number(h.cloud_cover?.[idx] ?? 60);
            const pressureHpa = Number(h.surface_pressure?.[idx] ?? 1005);
            const precipMm = Number(h.precipitation?.[idx] ?? 0);
            const snowCm = Number(h.snowfall?.[idx] ?? 0);
            const rainMm = snowCm > 0 ? 0 : precipMm;
            const humidity = Number(h.relative_humidity_2m?.[idx] ?? 65);
            const apparentTempC = Number(h.apparent_temperature?.[idx] ?? tempC);

            const reading = mapWeatherToTeyvat({
              time: String(h.time[idx]),
              temperatureC: Number(tempC),
              apparentTempC,
              humidityPct: humidity,
              isDay,
              precipitationMm: precipMm,
              rainMm,
              showersMm: 0,
              snowfallCm: snowCm,
              weatherCode: wmo,
              cloudCoverPct: clouds,
              surfacePressureHpa: pressureHpa,
              windSpeedKmh: windKmh,
              windDirectionDeg: ((idx * 41) % 360),
              windGustsKmh: gustsKmh,
              visibilityM: precipMm > 2 ? 5500 : 10000,
              uvIndex: isDay && clouds < 35 ? 5 : 1,
              precipProbPct: precipMm > 0 ? 90 : 20,
            });

            if (reading.dominant === 'electro' || reading.dominant === 'anemo') {
              candidatesByElement[reading.dominant].push({
                cityId: city.id,
                continent: city.continent,
                countryCode: city.countryCode,
                difficulty: difficultyOf(city.population),
                observedDate: String(h.time[idx]).slice(0, 10),
                localTime: String(h.time[idx]).slice(11, 16),
                isDay,
                element: reading.dominant,
                secondary: reading.secondary,
                reaction: reading.reaction ? reading.reaction.name : null,
                tempC: Math.round(Number(tempC) * 10) / 10,
                apparentTempC: Math.round(apparentTempC * 10) / 10,
                humidity: Math.round(humidity),
                windKmh: Math.round(windKmh),
                clouds: Math.round(clouds),
                precipMm: Math.round(precipMm * 10) / 10,
                snowCm: Math.round(snowCm * 10) / 10,
                wmo,
                conditions: reading.wmoLabel,
              });
            }
          }
        }
      }
      // Small courtesy pause between archive batches
      await new Promise((r) => setTimeout(r, 350));
    }
  }

  console.log('\nRaw candidate pool per element:');
  for (const el of ELEMENTS) {
    console.log(`  • ${el.padEnd(7)}: ${candidatesByElement[el].length} candidates`);
  }

  // Deterministic balanced selection of 366 puzzles:
  // Rotate evenly across elements & continents, avoiding city repeats within 45 days and back-to-back countries
  const rng = seededRandom(20261213);
  for (const el of ELEMENTS) {
    const arr = candidatesByElement[el];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
  }

  const puzzles = [];
  const lastCityIndex = new Map();
  const continentCounts = {};
  const elementCounts = Object.fromEntries(ELEMENTS.map((e) => [e, 0]));
  const diffCounts = { standard: 0, traveler: 0, archivist: 0 };

  for (let dayNum = 0; dayNum < TARGET_PUZZLES; dayNum++) {
    // Pick element in rotating order (falling back to least-used available if one pool runs thin)
    const desiredEl = ELEMENTS[dayNum % ELEMENTS.length];
    const tryOrder = [
      desiredEl,
      ...ELEMENTS.filter((e) => e !== desiredEl).sort((a, b) => elementCounts[a] - elementCounts[b]),
    ];

    let chosen = null;
    const prevCountry = puzzles.length ? puzzles[puzzles.length - 1].countryCode : '';

    for (const el of tryOrder) {
      const pool = candidatesByElement[el];
      if (!pool.length) continue;

      // Score candidate for diversity: prefer cities not seen in last 45 days, different country, underrepresented continent
      let bestIdx = -1;
      let bestScore = -1e9;
      for (let i = 0; i < Math.min(pool.length, 160); i++) {
        const cand = pool[i];
        const prevSeen = lastCityIndex.has(cand.cityId) ? dayNum - lastCityIndex.get(cand.cityId) : 999;
        if (prevSeen < 35 && pool.length > 30) continue;
        let score = Math.min(prevSeen, 120);
        if (cand.countryCode !== prevCountry) score += 25;
        score -= (continentCounts[cand.continent] || 0) * 1.4;
        score -= (diffCounts[cand.difficulty] || 0) * 0.6;
        if (score > bestScore) {
          bestScore = score;
          bestIdx = i;
        }
      }
      if (bestIdx >= 0) {
        chosen = pool.splice(bestIdx, 1)[0];
        break;
      }
    }

    if (!chosen) break;

    lastCityIndex.set(chosen.cityId, dayNum);
    elementCounts[chosen.element]++;
    continentCounts[chosen.continent] = (continentCounts[chosen.continent] || 0) + 1;
    diffCounts[chosen.difficulty]++;

    puzzles.push({
      puzzleNumber: dayNum + 1,
      cityId: chosen.cityId,
      observedDate: chosen.observedDate,
      localTime: chosen.localTime,
      isDay: chosen.isDay,
      element: chosen.element,
      secondary: chosen.secondary,
      reaction: chosen.reaction,
      tempC: chosen.tempC,
      apparentTempC: chosen.apparentTempC,
      humidity: chosen.humidity,
      windKmh: chosen.windKmh,
      clouds: chosen.clouds,
      precipMm: chosen.precipMm,
      snowCm: chosen.snowCm,
      wmo: chosen.wmo,
      conditions: chosen.conditions,
      difficulty: chosen.difficulty,
    });
  }

  const output = {
    schemaVersion: 1,
    epochDateUtc: '2026-12-01',
    rolloverUtc: '00:00 UTC',
    generatedAt: new Date().toISOString(),
    attribution: 'Historical weather data by Open-Meteo.com (Historical Forecast API, CC BY 4.0) · Cities via GeoNames.org (CC BY 4.0)',
    weightedCallsUsed: totalWeightedCalls,
    totalPuzzles: puzzles.length,
    distribution: {
      elements: elementCounts,
      continents: continentCounts,
      difficulty: diffCounts,
    },
    puzzles,
  };

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  const serialized = JSON.stringify(output);
  fs.writeFileSync(OUT_PATH, serialized, 'utf8');

  console.log(`\n✓ GENERATED ${puzzles.length} DAILY PUZZLES -> public/data/puzzles.json (${(serialized.length / 1024).toFixed(1)} KB)`);
  console.log(`  • Total Open-Meteo Archive weighted calls: ${totalWeightedCalls} (${((totalWeightedCalls / 10000) * 100).toFixed(1)}% of 1 day's free limit)`);
  console.log('  • Element distribution:', elementCounts);
  console.log('  • Continent distribution:', continentCounts);
  console.log('  • Difficulty distribution:', diffCounts);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
