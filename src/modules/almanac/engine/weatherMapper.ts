import type {
  CurrentWeather,
  DailyForecast,
  ElementId,
  ElementalReactionResult,
  MoonInfo,
  SolarInfo,
  TeyvatReading,
  TimePhase,
} from '../types';

/** WMO Weather Interpretation Codes (Open-Meteo standard) */
export function describeWmoCode(code: number): string {
  const table: Record<number, string> = {
    0: 'Clear sky',
    1: 'Mainly clear',
    2: 'Partly cloudy',
    3: 'Overcast',
    45: 'Fog',
    48: 'Depositing rime fog',
    51: 'Light drizzle',
    53: 'Moderate drizzle',
    55: 'Dense drizzle',
    56: 'Light freezing drizzle',
    57: 'Dense freezing drizzle',
    61: 'Slight rain',
    63: 'Moderate rain',
    65: 'Heavy rain',
    66: 'Light freezing rain',
    67: 'Heavy freezing rain',
    71: 'Slight snowfall',
    73: 'Moderate snowfall',
    75: 'Heavy snowfall',
    77: 'Snow grains',
    80: 'Slight rain showers',
    81: 'Moderate rain showers',
    82: 'Violent rain showers',
    85: 'Slight snow showers',
    86: 'Heavy snow showers',
    95: 'Thunderstorm',
    96: 'Thunderstorm with slight hail',
    99: 'Thunderstorm with heavy hail',
  };
  return table[code] ?? `Atmospheric condition (WMO ${code})`;
}

export function compassDirection(deg: number): string {
  const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  const idx = Math.round((((deg % 360) + 360) % 360) / 22.5) % 16;
  return dirs[idx];
}

/** Deterministic astronomical moon phase from UTC timestamp (J2000 reference New Moon) */
export function computeMoonPhase(date = new Date()): MoonInfo {
  const synodicMonthDays = 29.53058867;
  const knownNewMoonMs = Date.UTC(2000, 0, 6, 18, 14, 0);
  const diffDays = (date.getTime() - knownNewMoonMs) / 86400000;
  const phase = ((diffDays % synodicMonthDays) + synodicMonthDays) % synodicMonthDays / synodicMonthDays;
  const illuminationPct = Math.round(((1 - Math.cos(phase * Math.PI * 2)) / 2) * 100);

  let label = 'New Moon';
  if (phase >= 0.03 && phase < 0.22) label = 'Waxing Crescent';
  else if (phase >= 0.22 && phase < 0.28) label = 'First Quarter';
  else if (phase >= 0.28 && phase < 0.47) label = 'Waxing Gibbous';
  else if (phase >= 0.47 && phase < 0.53) label = 'Full Moon';
  else if (phase >= 0.53 && phase < 0.72) label = 'Waning Gibbous';
  else if (phase >= 0.72 && phase < 0.78) label = 'Last Quarter';
  else if (phase >= 0.78 && phase < 0.97) label = 'Waning Crescent';

  return { phase, illuminationPct, label };
}

function parseLocalMinutes(isoLocal: string): number {
  const match = isoLocal.match(/T(\d{2}):(\d{2})/);
  if (!match) return 720;
  return Number(match[1]) * 60 + Number(match[2]);
}

function formatClock(isoLocal: string): string {
  const match = isoLocal.match(/T(\d{2}:\d{2})/);
  return match ? match[1] : '--:--';
}

/** Compute real local solar elevation (-1 midnight -> 0 horizon -> +1 noon) & TimePhase */
export function computeSolarInfo(current: CurrentWeather, today?: DailyForecast): SolarInfo {
  const nowMin = parseLocalMinutes(current.time);
  const riseMin = today ? parseLocalMinutes(today.sunrise) : 390;
  const setMin = today ? parseLocalMinutes(today.sunset) : 1140;
  const dayLen = Math.max(60, setMin - riseMin);

  let elevation = 0;
  let daylightProgress = 0;
  if (nowMin >= riseMin && nowMin <= setMin) {
    daylightProgress = (nowMin - riseMin) / dayLen;
    elevation = Math.sin(daylightProgress * Math.PI); // 0 at sunrise/sunset, 1 at solar noon
  } else {
    const nightLen = 1440 - dayLen;
    const sinceSunset = nowMin > setMin ? nowMin - setMin : 1440 - setMin + nowMin;
    const nightProgress = Math.min(1, Math.max(0, sinceSunset / Math.max(60, nightLen)));
    elevation = -Math.sin(nightProgress * Math.PI);
    daylightProgress = nowMin > setMin ? 1 : 0;
  }

  // Twilight window: within ~48 minutes of sunrise or sunset
  const nearSunrise = Math.abs(nowMin - riseMin) <= 48;
  const nearSunset = Math.abs(nowMin - setMin) <= 52;
  let phase: TimePhase = current.isDay ? 'day' : 'night';
  if (nearSunrise || nearSunset) {
    phase = 'twilight';
  } else if (elevation < -0.08) {
    phase = 'night';
  } else if (elevation > 0.14) {
    phase = 'day';
  }

  return {
    elevation,
    phase,
    daylightProgress,
    sunriseLabel: today ? formatClock(today.sunrise) : '06:30',
    sunsetLabel: today ? formatClock(today.sunset) : '19:00',
    localTimeLabel: formatClock(current.time),
  };
}

const REACTION_TABLE: Record<string, { name: string; reason: string }> = {
  'cryo+hydro': { name: 'Frozen', reason: 'Sub-zero chill locking wet precipitation into ice' },
  'electro+hydro': { name: 'Electro-Charged', reason: 'Storm electricity crackling across rain-drenched air' },
  'hydro+pyro': { name: 'Vaporize', reason: 'Warm rain & tropical heat lifting luminous mist' },
  'dendro+hydro': { name: 'Bloom', reason: 'Gentle soaking moisture nourishing mild verdant air' },
  'cryo+pyro': { name: 'Melt', reason: 'Bright radiant sun breaking against cold winter air' },
  'electro+pyro': { name: 'Overloaded', reason: 'Intense heat colliding with storm-charged clouds' },
  'dendro+pyro': { name: 'Burning', reason: 'High heat and sun pressing against humid air' },
  'cryo+electro': { name: 'Superconduct', reason: 'Freezing front charged with biting storm energy' },
  'dendro+electro': { name: 'Quicken', reason: 'Humid temperate canopy charged by approaching thunder' },
  'anemo+hydro': { name: 'Hydro Swirl', reason: 'Driving winds sweeping rain and mist sideways' },
  'anemo+pyro': { name: 'Pyro Swirl', reason: 'Hot dry gusts sweeping across open skies' },
  'anemo+cryo': { name: 'Cryo Swirl', reason: 'Biting polar gales whipping cold air and frost' },
  'anemo+electro': { name: 'Electro Swirl', reason: 'Squall gusts accelerating storm currents' },
  'geo+hydro': { name: 'Hydro Crystallize', reason: 'Stable high-pressure air meeting coastal moisture' },
  'geo+pyro': { name: 'Pyro Crystallize', reason: 'Dry crystalline sunlight baking calm stone' },
  'geo+cryo': { name: 'Cryo Crystallize', reason: 'Crisp, cloudless cold under steady high pressure' },
  'geo+electro': { name: 'Electro Crystallize', reason: 'Dense atmospheric pressure before thunder breaks' },
};

const TIE_PRIORITY: ElementId[] = ['electro', 'cryo', 'hydro', 'pyro', 'anemo', 'dendro', 'geo'];

/**
 * Deterministic Weather-to-Teyvat Scoring Engine (implements MAPPING.md exactly).
 */
export function mapWeatherToTeyvat(
  current: CurrentWeather,
  today?: DailyForecast
): TeyvatReading {
  const wmo = current.weatherCode;
  const temp = current.temperatureC;
  const feels = current.apparentTempC;
  const hum = current.humidityPct;
  const wind = current.windSpeedKmh;
  const gusts = current.windGustsKmh;
  const precip = current.precipitationMm;
  const rain = current.rainMm + current.showersMm;
  const snow = current.snowfallCm;
  const clouds = current.cloudCoverPct;
  const pressure = current.surfacePressureHpa;
  const vis = current.visibilityM;
  const uv = current.uvIndex;

  const scores: Record<ElementId, number> = {
    hydro: 0,
    electro: 0,
    cryo: 0,
    pyro: 0,
    anemo: 0,
    dendro: 0,
    geo: 0,
  };

  // 1. HYDRO (Fontaine)
  const isRainWmo = (wmo >= 51 && wmo <= 55) || (wmo >= 61 && wmo <= 65) || (wmo >= 80 && wmo <= 82);
  if (isRainWmo) scores.hydro += 68;
  if ((rain > 0 || precip > 0.1) && temp > 1) {
    scores.hydro += 22 + Math.min(20, Math.round((rain || precip) * 5));
  }
  if (hum >= 80 && clouds >= 75 && temp > 3) scores.hydro += 28;
  if ((wmo === 45 || wmo === 48) && temp > 4) scores.hydro += 22;

  // 2. ELECTRO (Inazuma)
  if (wmo === 95 || wmo === 96 || wmo === 99) scores.electro += 95;
  if (precip >= 4 && gusts >= 35) scores.electro += 34;
  if (pressure <= 1002 && clouds >= 80 && hum >= 70) scores.electro += 24;

  // 3. CRYO (Snezhnaya)
  const isSnowWmo =
    wmo === 56 ||
    wmo === 57 ||
    wmo === 66 ||
    wmo === 67 ||
    (wmo >= 71 && wmo <= 77) ||
    wmo === 85 ||
    wmo === 86;
  if (isSnowWmo) scores.cryo += 85;
  if (snow > 0) scores.cryo += 35;
  if (temp <= 0 || feels <= -1) scores.cryo += 65;
  else if (temp <= 4) scores.cryo += 44;
  else if (temp <= 8) scores.cryo += 20;

  // 4. PYRO (Natlan)
  if (temp >= 30 || feels >= 32) scores.pyro += 72;
  else if (temp >= 26 || feels >= 27) scores.pyro += 48;
  if (uv >= 7.5) scores.pyro += 30;
  else if (uv >= 5.5) scores.pyro += 16;
  if ((wmo === 0 || wmo === 1) && temp >= 22 && clouds <= 30 && current.isDay) scores.pyro += 28;

  // 5. ANEMO (Mondstadt)
  if (wind >= 36 || gusts >= 55) scores.anemo += 76;
  else if (wind >= 24 || gusts >= 38) scores.anemo += 52;
  else if (wind >= 16 && precip === 0) scores.anemo += 28;
  if ((wmo === 1 || wmo === 2) && temp >= 10 && temp <= 24 && wind >= 12) scores.anemo += 18;

  // 6. DENDRO (Sumeru)
  if (temp >= 13 && temp <= 26) scores.dendro += 26;
  if (hum >= 62 && hum <= 88) scores.dendro += 30;
  if (wmo >= 1 && wmo <= 3 && clouds >= 25 && clouds <= 80 && precip < 0.5) scores.dendro += 20;
  if (vis < 9000 && temp >= 12 && wind < 18) scores.dendro += 16;

  // 7. GEO (Liyue)
  if (precip === 0 && hum <= 58 && wind < 20) scores.geo += 46;
  if (pressure >= 1018) scores.geo += 18;
  if (hum <= 42 && temp >= 6 && temp <= 25) scores.geo += 24;
  if (vis < 8000 && hum < 55) scores.geo += 22;

  // Ensure a clean baseline if everything scored 0
  const maxAny = Math.max(...Object.values(scores));
  if (maxAny === 0) scores.geo = 25;

  const ranked = [...TIE_PRIORITY].sort((a, b) => {
    if (scores[b] !== scores[a]) return scores[b] - scores[a];
    return TIE_PRIORITY.indexOf(a) - TIE_PRIORITY.indexOf(b);
  });

  const dominant = ranked[0];
  const runnerUp = ranked[1];
  const dominantScore = scores[dominant];
  const runnerScore = scores[runnerUp];

  const secondary: ElementId | null =
    runnerScore >= 28 && runnerScore >= dominantScore * 0.45 ? runnerUp : null;

  let reaction: ElementalReactionResult | null = null;
  if (secondary) {
    const key = [dominant, secondary].sort().join('+');
    const hit = REACTION_TABLE[key];
    if (hit) {
      reaction = { name: hit.name, pair: [dominant, secondary], weatherReason: hit.reason };
    }
  }

  const solar = computeSolarInfo(current, today);
  const moon = computeMoonPhase();
  const wmoLabel = describeWmoCode(wmo);

  const rationaleParts: string[] = [];
  if (dominant === 'hydro') {
    if (isRainWmo || rain > 0 || precip > 0.1) rationaleParts.push(`${wmoLabel.toLowerCase()} (${precip.toFixed(1)} mm)`);
    else rationaleParts.push(`${hum}% humidity under ${clouds}% cloud deck`);
  } else if (dominant === 'electro') {
    rationaleParts.push(`${wmoLabel.toLowerCase()} & convective pressure (${Math.round(pressure)} hPa)`);
  } else if (dominant === 'cryo') {
    rationaleParts.push(`${Math.round(temp)}°C cold air${snow > 0 ? ` with ${snow.toFixed(1)} cm snow` : ''}`);
  } else if (dominant === 'pyro') {
    rationaleParts.push(`${Math.round(temp)}°C warmth (feels ${Math.round(feels)}°C, UV ${uv.toFixed(1)})`);
  } else if (dominant === 'anemo') {
    rationaleParts.push(`${Math.round(wind)} km/h wind from ${compassDirection(current.windDirectionDeg)} (gusts ${Math.round(gusts)} km/h)`);
  } else if (dominant === 'dendro') {
    rationaleParts.push(`mild ${Math.round(temp)}°C air at ${hum}% humidity`);
  } else {
    rationaleParts.push(`calm, dry air (${hum}% RH, ${Math.round(wind)} km/h wind, ${Math.round(pressure)} hPa)`);
  }

  const rationale = `Dominant ${dominant.toUpperCase()} (${dominantScore} pts) driven by ${rationaleParts.join(', ')}.`;

  const plainSummary = `${wmoLabel} at ${Math.round(temp)} degrees Celsius (feels like ${Math.round(
    feels
  )}), ${hum}% humidity, wind ${Math.round(wind)} km/h from ${compassDirection(
    current.windDirectionDeg
  )}, ${clouds}% cloud cover. Local sky phase: ${solar.phase}; lunar phase: ${moon.label} (${
    moon.illuminationPct
  }% illuminated). Mapped to ${dominant.toUpperCase()}${
    reaction ? ` with ${reaction.name} reaction` : ''
  }.`;

  return {
    dominant,
    secondary,
    reaction,
    scores,
    wmoLabel,
    plainSummary,
    rationale,
    solar,
    moon,
  };
}
