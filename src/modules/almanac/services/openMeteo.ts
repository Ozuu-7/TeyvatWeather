import type { DailyForecast, GeoLocation, WeatherBundle } from '../types';

const FORECAST_API = 'https://api.open-meteo.com/v1/forecast';
const GEOCODE_API = 'https://geocoding-api.open-meteo.com/v1/search';
const CACHE_TTL_MS = 12 * 60 * 1000; // 12 minutes to respect Open-Meteo fair-use limit
const CACHE_PREFIX = 'teyvat-almanac:weather:v1:';

export const PRESET_LOCATIONS: GeoLocation[] = [
  {
    id: 'bergen-no',
    name: 'Bergen',
    admin1: 'Vestland',
    country: 'Norway',
    countryCode: 'NO',
    latitude: 60.3913,
    longitude: 5.3221,
    timezone: 'Europe/Oslo',
  },
  {
    id: 'reykjavik-is',
    name: 'Reykjavík',
    admin1: 'Capital Region',
    country: 'Iceland',
    countryCode: 'IS',
    latitude: 64.1466,
    longitude: -21.9426,
    timezone: 'Atlantic/Reykjavik',
  },
  {
    id: 'cairo-eg',
    name: 'Cairo',
    admin1: 'Cairo',
    country: 'Egypt',
    countryCode: 'EG',
    latitude: 30.0444,
    longitude: 31.2357,
    timezone: 'Africa/Cairo',
  },
  {
    id: 'london-gb',
    name: 'London',
    admin1: 'England',
    country: 'United Kingdom',
    countryCode: 'GB',
    latitude: 51.5072,
    longitude: -0.1276,
    timezone: 'Europe/London',
  },
  {
    id: 'wellington-nz',
    name: 'Wellington',
    admin1: 'Wellington',
    country: 'New Zealand',
    countryCode: 'NZ',
    latitude: -41.2865,
    longitude: 174.7762,
    timezone: 'Pacific/Auckland',
  },
  {
    id: 'singapore-sg',
    name: 'Singapore',
    admin1: 'Central Singapore',
    country: 'Singapore',
    countryCode: 'SG',
    latitude: 1.3521,
    longitude: 103.8198,
    timezone: 'Asia/Singapore',
  },
];

function cacheKey(loc: GeoLocation): string {
  return `${CACHE_PREFIX}${loc.latitude.toFixed(2)}_${loc.longitude.toFixed(2)}`;
}

function readCache(loc: GeoLocation): WeatherBundle | null {
  try {
    const raw = localStorage.getItem(cacheKey(loc));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WeatherBundle;
    if (Date.now() - parsed.fetchedAt > CACHE_TTL_MS) return null;
    return { ...parsed, location: loc, fromCache: true };
  } catch {
    return null;
  }
}

function writeCache(bundle: WeatherBundle): void {
  try {
    localStorage.setItem(cacheKey(bundle.location), JSON.stringify(bundle));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

/** Graceful offline/error fallback sample (clearly marked as fallback, never blank!) */
export function buildGracefulFallback(loc: GeoLocation): WeatherBundle {
  const now = new Date();
  const isoDate = now.toISOString().slice(0, 10);
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');

  return {
    location: loc,
    timezone: loc.timezone ?? 'UTC',
    utcOffsetSeconds: 0,
    fetchedAt: Date.now(),
    fromCache: false,
    isFallback: true,
    current: {
      time: `${isoDate}T${hh}:${mm}`,
      temperatureC: 12.4,
      apparentTempC: 11.1,
      humidityPct: 86,
      isDay: now.getHours() >= 7 && now.getHours() < 19,
      precipitationMm: 2.6,
      rainMm: 2.6,
      showersMm: 0,
      snowfallCm: 0,
      weatherCode: 61,
      cloudCoverPct: 84,
      surfacePressureHpa: 1009,
      windSpeedKmh: 19,
      windDirectionDeg: 225,
      windGustsKmh: 31,
      visibilityM: 7200,
      uvIndex: 1.4,
      precipProbPct: 80,
    },
    daily: [
      {
        date: isoDate,
        weatherCode: 61,
        tempMaxC: 14,
        tempMinC: 9,
        sunrise: `${isoDate}T07:12`,
        sunset: `${isoDate}T18:38`,
        uvIndexMax: 2.2,
        precipitationSumMm: 8.4,
        rainSumMm: 8.4,
        snowfallSumCm: 0,
        precipProbMaxPct: 85,
        windSpeedMaxKmh: 24,
        windDirectionDominantDeg: 220,
      },
    ],
  };
}

export async function fetchOpenMeteoWeather(
  location: GeoLocation,
  forceRefresh = false
): Promise<WeatherBundle> {
  if (!forceRefresh) {
    const cached = readCache(location);
    if (cached) return cached;
  }

  const params = new URLSearchParams({
    latitude: location.latitude.toFixed(4),
    longitude: location.longitude.toFixed(4),
    current: [
      'temperature_2m',
      'relative_humidity_2m',
      'apparent_temperature',
      'is_day',
      'precipitation',
      'rain',
      'showers',
      'snowfall',
      'weather_code',
      'cloud_cover',
      'surface_pressure',
      'wind_speed_10m',
      'wind_direction_10m',
      'wind_gusts_10m',
    ].join(','),
    hourly: 'visibility,uv_index,precipitation_probability',
    daily: [
      'weather_code',
      'temperature_2m_max',
      'temperature_2m_min',
      'sunrise',
      'sunset',
      'uv_index_max',
      'precipitation_sum',
      'rain_sum',
      'snowfall_sum',
      'precipitation_probability_max',
      'wind_speed_10m_max',
      'wind_direction_10m_dominant',
    ].join(','),
    timezone: 'auto',
    forecast_days: '7',
  });

  const res = await fetch(`${FORECAST_API}?${params.toString()}`);
  if (res.status === 429) {
    throw new Error('RATE_LIMIT');
  }
  if (!res.ok) {
    throw new Error(`HTTP_${res.status}`);
  }

  const data = await res.json();
  const c = data.current ?? {};
  const h = data.hourly ?? {};
  const d = data.daily ?? {};

  // Match current hour in hourly arrays for visibility, UV, precipitation probability
  const curHourPrefix = String(c.time ?? '').slice(0, 13);
  const hourlyTimes: string[] = Array.isArray(h.time) ? h.time : [];
  let hIdx = hourlyTimes.findIndex((t) => t.startsWith(curHourPrefix));
  if (hIdx < 0) hIdx = 0;

  const daily: DailyForecast[] = (d.time ?? []).map((date: string, i: number) => ({
    date,
    weatherCode: Number(d.weather_code?.[i] ?? 0),
    tempMaxC: Number(d.temperature_2m_max?.[i] ?? 0),
    tempMinC: Number(d.temperature_2m_min?.[i] ?? 0),
    sunrise: String(d.sunrise?.[i] ?? `${date}T06:30`),
    sunset: String(d.sunset?.[i] ?? `${date}T18:30`),
    uvIndexMax: Number(d.uv_index_max?.[i] ?? 0),
    precipitationSumMm: Number(d.precipitation_sum?.[i] ?? 0),
    rainSumMm: Number(d.rain_sum?.[i] ?? 0),
    snowfallSumCm: Number(d.snowfall_sum?.[i] ?? 0),
    precipProbMaxPct: Number(d.precipitation_probability_max?.[i] ?? 0),
    windSpeedMaxKmh: Number(d.wind_speed_10m_max?.[i] ?? 0),
    windDirectionDominantDeg: Number(d.wind_direction_10m_dominant?.[i] ?? 0),
  }));

  const bundle: WeatherBundle = {
    location: {
      ...location,
      timezone: data.timezone ?? location.timezone,
    },
    timezone: data.timezone ?? 'UTC',
    utcOffsetSeconds: Number(data.utc_offset_seconds ?? 0),
    fetchedAt: Date.now(),
    fromCache: false,
    current: {
      time: String(c.time ?? new Date().toISOString().slice(0, 16)),
      temperatureC: Number(c.temperature_2m ?? 15),
      apparentTempC: Number(c.apparent_temperature ?? c.temperature_2m ?? 15),
      humidityPct: Number(c.relative_humidity_2m ?? 60),
      isDay: Number(c.is_day ?? 1) === 1,
      precipitationMm: Number(c.precipitation ?? 0),
      rainMm: Number(c.rain ?? 0),
      showersMm: Number(c.showers ?? 0),
      snowfallCm: Number(c.snowfall ?? 0),
      weatherCode: Number(c.weather_code ?? 0),
      cloudCoverPct: Number(c.cloud_cover ?? 0),
      surfacePressureHpa: Number(c.surface_pressure ?? 1013),
      windSpeedKmh: Number(c.wind_speed_10m ?? 0),
      windDirectionDeg: Number(c.wind_direction_10m ?? 0),
      windGustsKmh: Number(c.wind_gusts_10m ?? 0),
      visibilityM: Number(h.visibility?.[hIdx] ?? 10000),
      uvIndex: Number(h.uv_index?.[hIdx] ?? 0),
      precipProbPct: Number(h.precipitation_probability?.[hIdx] ?? 0),
    },
    daily,
  };

  writeCache(bundle);
  return bundle;
}

export async function searchOpenMeteoCities(query: string): Promise<GeoLocation[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const params = new URLSearchParams({
    name: trimmed,
    count: '8',
    language: 'en',
    format: 'json',
  });

  const res = await fetch(`${GEOCODE_API}?${params.toString()}`);
  if (!res.ok) return [];
  const data = await res.json();
  const list = Array.isArray(data.results) ? data.results : [];

  return list.map((r: Record<string, unknown>) => ({
    id: `om-${r.id}`,
    name: String(r.name ?? trimmed),
    admin1: r.admin1 ? String(r.admin1) : undefined,
    country: String(r.country ?? ''),
    countryCode: r.country_code ? String(r.country_code) : undefined,
    latitude: Number(r.latitude ?? 0),
    longitude: Number(r.longitude ?? 0),
    timezone: r.timezone ? String(r.timezone) : undefined,
  }));
}

export function requestBrowserGeolocation(): Promise<GeoLocation> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new Error('GEOLOCATION_UNSUPPORTED'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          id: `geo-${pos.coords.latitude.toFixed(2)}-${pos.coords.longitude.toFixed(2)}`,
          name: 'Your Sky',
          country: `${pos.coords.latitude.toFixed(2)}°, ${pos.coords.longitude.toFixed(2)}°`,
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
      },
      (err) => {
        reject(new Error(err.code === 1 ? 'PERMISSION_DENIED' : 'POSITION_UNAVAILABLE'));
      },
      { enableHighAccuracy: false, timeout: 9000, maximumAge: 300000 }
    );
  });
}
