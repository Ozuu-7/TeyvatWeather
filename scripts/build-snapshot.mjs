/**
 * TEYVAT WEATHER — Wayfinder Scheduled Snapshot Builder
 * -------------------------------------------------------------------------
 * Fetches live current weather for all 180 curated GeoNames cities from
 * Open-Meteo using EXACTLY 10 current variables (weight = 1.0x per city),
 * runs the shared deterministic Weather-to-Teyvat mapping engine, and writes
 * a compact snapshot.json for static GitHub Pages / CDN delivery.
 *
 * Visitor browsers NEVER call Open-Meteo for Wayfinder.
 *
 * Usage:
 *   npm run snapshot
 *   SIMULATE_FAILURE=1 node scripts/build-snapshot.mjs   (tests fallback preservation)
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CITIES_PATH = path.join(ROOT, 'data/cities.json');
const PUBLIC_SNAPSHOT_PATH = path.join(ROOT, 'public/data/snapshot.json');
const DATA_OUT_DIR = path.join(ROOT, 'data-out');
const DATA_OUT_SNAPSHOT_PATH = path.join(DATA_OUT_DIR, 'snapshot.json');

// Exactly 10 current variables -> Open-Meteo call weight multiplier = 1.0x
const CURRENT_VARS = [
  'temperature_2m',
  'relative_humidity_2m',
  'apparent_temperature',
  'is_day',
  'precipitation',
  'rain',
  'snowfall',
  'weather_code',
  'cloud_cover',
  'wind_speed_10m',
];

const BATCH_SIZE = 90; // 2 clean bulk requests for 180 cities (well under URL length limits; still 180 total weighted calls)
const RETRY_DELAYS_MS = [2000, 6000, 15000];

async function loadMapper() {
  const result = await build({
    stdin: {
      contents: `export { mapWeatherToTeyvat, describeWmoCode } from './src/modules/almanac/engine/weatherMapper.ts';`,
      resolveDir: ROOT,
      loader: 'ts',
    },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    alias: { '@': path.join(ROOT, 'src') },
  });
  const code = result.outputFiles[0].text;
  return import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));
}

async function fetchBatchWithRetry(batch) {
  if (process.env.SIMULATE_FAILURE === '1') {
    throw new Error('SIMULATED_FAILURE: Testing preservation of last-good snapshot.json');
  }

  const params = new URLSearchParams({
    latitude: batch.map((c) => c.lat.toFixed(4)).join(','),
    longitude: batch.map((c) => c.lon.toFixed(4)).join(','),
    current: CURRENT_VARS.join(','),
    timezone: 'auto',
    forecast_days: '1',
  });
  const url = `https://api.open-meteo.com/v1/forecast?${params.toString()}`;

  let lastErr = null;
  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'TeyvatWeatherSnapshot/1.0 (non-commercial fan project; CC BY 4.0)' },
      });
      if (res.status === 429 || res.status >= 500) {
        throw new Error(`HTTP_${res.status}`);
      }
      if (!res.ok) {
        throw new Error(`HTTP_${res.status}`);
      }
      const json = await res.json();
      return Array.isArray(json) ? json : [json];
    } catch (err) {
      lastErr = err;
      if (attempt < RETRY_DELAYS_MS.length) {
        const waitMs = RETRY_DELAYS_MS[attempt];
        console.warn(`  Batch attempt ${attempt + 1} failed (${err.message}); retrying in ${waitMs / 1000}s...`);
        await new Promise((r) => setTimeout(r, waitMs));
      }
    }
  }
  throw lastErr;
}

async function run() {
  const cities = JSON.parse(fs.readFileSync(CITIES_PATH, 'utf8'));
  const { mapWeatherToTeyvat } = await loadMapper();

  console.log(`Teyvat Weather Snapshot Builder — ${cities.length} cities · ${CURRENT_VARS.length} current variables`);

  const rawResponses = [];
  let httpRequests = 0;

  try {
    for (let i = 0; i < cities.length; i += BATCH_SIZE) {
      const slice = cities.slice(i, i + BATCH_SIZE);
      httpRequests++;
      const batchRes = await fetchBatchWithRetry(slice);
      if (batchRes.length !== slice.length) {
        throw new Error(`Expected ${slice.length} results, received ${batchRes.length}`);
      }
      rawResponses.push(...batchRes);
    }
  } catch (err) {
    console.error(`\n✗ SNAPSHOT REFRESH FAILED: ${err.message}`);
    const hasExisting = fs.existsSync(PUBLIC_SNAPSHOT_PATH);
    if (hasExisting) {
      console.log(`✓ PRESERVING LAST-GOOD SNAPSHOT at ${PUBLIC_SNAPSHOT_PATH} (untouched).`);
      fs.mkdirSync(DATA_OUT_DIR, { recursive: true });
      fs.copyFileSync(PUBLIC_SNAPSHOT_PATH, DATA_OUT_SNAPSHOT_PATH);
      process.exit(0); // Graceful keep-last-good exit for scheduled CI
    }
    process.exit(1);
  }

  const elementCounts = {
    hydro: 0,
    electro: 0,
    cryo: 0,
    pyro: 0,
    anemo: 0,
    dendro: 0,
    geo: 0,
  };

  const generatedAt = new Date().toISOString();

  const items = cities.map((city, idx) => {
    const raw = rawResponses[idx] || {};
    const c = raw.current || {};

    const currentWeather = {
      time: String(c.time || generatedAt.slice(0, 16)),
      temperatureC: Number(c.temperature_2m ?? 15),
      apparentTempC: Number(c.apparent_temperature ?? c.temperature_2m ?? 15),
      humidityPct: Number(c.relative_humidity_2m ?? 55),
      isDay: Number(c.is_day ?? 1) === 1,
      precipitationMm: Number(c.precipitation ?? 0),
      rainMm: Number(c.rain ?? 0),
      showersMm: 0,
      snowfallCm: Number(c.snowfall ?? 0),
      weatherCode: Number(c.weather_code ?? 0),
      cloudCoverPct: Number(c.cloud_cover ?? 0),
      surfacePressureHpa: 1013, // Neutral baseline (keeps query <= 10 variables!)
      windSpeedKmh: Number(c.wind_speed_10m ?? 0),
      windDirectionDeg: 0,
      windGustsKmh: Number(c.wind_speed_10m ?? 0) * 1.25,
      visibilityM: 10000,
      uvIndex: Number(c.is_day ?? 1) === 1 && Number(c.cloud_cover ?? 50) < 35 ? 6 : 1,
      precipProbPct: Number(c.precipitation ?? 0) > 0 ? 80 : 10,
    };

    const reading = mapWeatherToTeyvat(currentWeather);
    elementCounts[reading.dominant]++;

    const localClock = String(c.time || '').slice(11, 16) || '--:--';

    return {
      id: city.id,
      element: reading.dominant,
      secondary: reading.secondary,
      reaction: reading.reaction ? reading.reaction.name : null,
      scores: reading.scores,
      tempC: Math.round(currentWeather.temperatureC * 10) / 10,
      humidity: Math.round(currentWeather.humidityPct),
      windKmh: Math.round(currentWeather.windSpeedKmh),
      precipMm: Math.round(currentWeather.precipitationMm * 10) / 10,
      wmo: currentWeather.weatherCode,
      conditions: reading.wmoLabel,
      isDay: currentWeather.isDay,
      localTime: localClock,
    };
  });

  // Open-Meteo weighted API call math: nLocations * max(1, nDays/14) * max(1, nVars/10)
  const weightedCallsPerRun = cities.length * Math.max(1, 1 / 14) * Math.max(1, CURRENT_VARS.length / 10);
  const dailyCalls = weightedCallsPerRun * 8; // every 3 hours
  const monthlyCalls = dailyCalls * 30;

  const snapshot = {
    schemaVersion: 1,
    generatedAt,
    attribution: 'Weather data by Open-Meteo.com (CC BY 4.0) · City dataset via GeoNames.org (CC BY 4.0)',
    cityCount: cities.length,
    apiBudget: {
      httpRequests,
      variablesPerCity: CURRENT_VARS.length,
      weightedCallsThisRun: weightedCallsPerRun,
      estimatedDailyCalls: dailyCalls,
      estimatedMonthlyCalls: monthlyCalls,
      freeDailyLimitPct: Math.round((dailyCalls / 10000) * 1000) / 10,
    },
    counts: elementCounts,
    cities: items,
  };

  fs.mkdirSync(path.dirname(PUBLIC_SNAPSHOT_PATH), { recursive: true });
  fs.mkdirSync(DATA_OUT_DIR, { recursive: true });
  const serialized = JSON.stringify(snapshot);
  fs.writeFileSync(PUBLIC_SNAPSHOT_PATH, serialized, 'utf8');
  fs.writeFileSync(DATA_OUT_SNAPSHOT_PATH, serialized, 'utf8');
  fs.writeFileSync(path.join(DATA_OUT_DIR, '.nojekyll'), '', 'utf8');

  console.log(`\n✓ SNAPSHOT GENERATED (${(serialized.length / 1024).toFixed(1)} KB)`);
  console.log(`  • Weighted Open-Meteo calls this run: ${weightedCallsPerRun} (${httpRequests} bulk HTTP requests, ${CURRENT_VARS.length} vars)`);
  console.log(`  • Daily budget (8 runs/day): ${dailyCalls.toLocaleString()} / 10,000 (${snapshot.apiBudget.freeDailyLimitPct}%)`);
  console.log(`  • Monthly budget (30 days): ${monthlyCalls.toLocaleString()} / 300,000 (${((monthlyCalls / 300000) * 100).toFixed(1)}%)`);
  console.log('  • Element distribution right now:', elementCounts);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
