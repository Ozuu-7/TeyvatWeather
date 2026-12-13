import type { ElementId, UnitSystem } from '@/modules/almanac/types';
import type { CuratedCity } from '@/shared/data/cities';
import { ELEMENTS_LORE } from '@/modules/almanac/data/elementsLore';

export type SkyguessrDifficulty = 'standard' | 'traveler' | 'archivist';

export interface SkyguessrPuzzle {
  puzzleNumber: number;
  cityId: string;
  observedDate: string;
  localTime: string;
  isDay: boolean;
  element: ElementId;
  secondary: ElementId | null;
  reaction: string | null;
  tempC: number;
  apparentTempC: number;
  humidity: number;
  windKmh: number;
  clouds: number;
  precipMm: number;
  snowCm: number;
  wmo: number;
  conditions: string;
  difficulty: SkyguessrDifficulty;
  sourceLabel?: 'historical' | 'live-snapshot';
}

export interface SkyguessrPuzzleBank {
  schemaVersion: number;
  epochDateUtc: string;
  rolloverUtc: string;
  generatedAt: string;
  attribution: string;
  weightedCallsUsed: number;
  totalPuzzles: number;
  distribution: {
    elements: Record<ElementId, number>;
    continents: Record<string, number>;
    difficulty: Record<SkyguessrDifficulty, number>;
  };
  puzzles: SkyguessrPuzzle[];
}

export type ProximityTier = 'bullseye' | 'scorching' | 'warm' | 'cool' | 'distant';

export interface SkyguessrGuess {
  guessNumber: number; // 1..7
  elementGlyph: ElementId;
  cityId: string;
  distanceKm: number;
  bearingDeg: number;
  compassLabel: string;
  compassArrow: string;
  proximity: ProximityTier;
  isCorrect: boolean;
}

export interface SkyguessrHint {
  step: number; // 1..7
  unlocksAfterGuesses: number; // 0..6
  elementId: ElementId;
  label: string;
  value: string;
  lockedText: string;
}

/** Seven guesses, one per Teyvat element */
export const GUESS_ELEMENTS: ElementId[] = [
  'hydro',
  'anemo',
  'geo',
  'electro',
  'dendro',
  'pyro',
  'cryo',
];

export const MAX_GUESSES = 7;

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const EARTH_RADIUS_KM = 6371;

/** Great-circle Haversine distance in kilometers */
export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLat = (lat2 - lat1) * DEG_TO_RAD;
  const dLon = (lon2 - lon1) * DEG_TO_RAD;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * DEG_TO_RAD) * Math.cos(lat2 * DEG_TO_RAD) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
  return Math.round(EARTH_RADIUS_KM * c);
}

/** Initial compass bearing from guessed city (lat1, lon1) toward target city (lat2, lon2) in 0..359 deg */
export function initialBearingDeg(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const phi1 = lat1 * DEG_TO_RAD;
  const phi2 = lat2 * DEG_TO_RAD;
  const dLon = (lon2 - lon1) * DEG_TO_RAD;
  const y = Math.sin(dLon) * Math.cos(phi2);
  const x = Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLon);
  return Math.round(((Math.atan2(y, x) * RAD_TO_DEG) + 360) % 360);
}

const COMPASS_8 = [
  { label: 'N', arrow: '↑' },
  { label: 'NE', arrow: '↗' },
  { label: 'E', arrow: '→' },
  { label: 'SE', arrow: '↘' },
  { label: 'S', arrow: '↓' },
  { label: 'SW', arrow: '↙' },
  { label: 'W', arrow: '←' },
  { label: 'NW', arrow: '↖' },
] as const;

export function bearingTo8Way(deg: number): { label: string; arrow: string } {
  const idx = Math.round((((deg % 360) + 360) % 360) / 45) % 8;
  return COMPASS_8[idx];
}

export function classifyProximity(distanceKm: number, isCorrect: boolean): ProximityTier {
  if (isCorrect || distanceKm === 0) return 'bullseye';
  if (distanceKm < 600) return 'scorching';
  if (distanceKm < 2000) return 'warm';
  if (distanceKm < 5000) return 'cool';
  return 'distant';
}

export function proximityLabel(tier: ProximityTier): string {
  switch (tier) {
    case 'bullseye':
      return 'Exact Match';
    case 'scorching':
      return 'Very Close';
    case 'warm':
      return 'Same Region';
    case 'cool':
      return 'Far';
    case 'distant':
      return 'Distant';
  }
}

export function evaluateGuess(
  guessCity: CuratedCity,
  targetCity: CuratedCity,
  guessNumber: number
): SkyguessrGuess {
  const isCorrect = guessCity.id === targetCity.id;
  const distanceKm = isCorrect ? 0 : haversineKm(guessCity.lat, guessCity.lon, targetCity.lat, targetCity.lon);
  const bearingDeg = isCorrect ? 0 : initialBearingDeg(guessCity.lat, guessCity.lon, targetCity.lat, targetCity.lon);
  const dir = isCorrect ? { label: 'HERE', arrow: '✦' } : bearingTo8Way(bearingDeg);
  const proximity = classifyProximity(distanceKm, isCorrect);
  const elementGlyph = GUESS_ELEMENTS[Math.min(GUESS_ELEMENTS.length - 1, Math.max(0, guessNumber - 1))];

  return {
    guessNumber,
    elementGlyph,
    cityId: guessCity.id,
    distanceKm,
    bearingDeg,
    compassLabel: dir.label,
    compassArrow: dir.arrow,
    proximity,
    isCorrect,
  };
}

export function formatDistance(km: number, units: UnitSystem): string {
  if (km === 0) return units === 'imperial' ? '0 mi' : '0 km';
  if (units === 'imperial') {
    const mi = Math.round(km * 0.621371);
    return `${mi.toLocaleString('en-US')} mi`;
  }
  return `${km.toLocaleString('en-US')} km`;
}

export function formatTemp(c: number, units: UnitSystem): string {
  if (units === 'imperial') return `${Math.round((c * 9) / 5 + 32)}°F`;
  return `${Math.round(c)}°C`;
}

export function formatWind(kmh: number, units: UnitSystem): string {
  if (units === 'imperial') return `${Math.round(kmh * 0.621371)} mph`;
  return `${Math.round(kmh)} km/h`;
}

export function formatPopulationBracket(pop: number): string {
  if (pop >= 10_000_000) return 'Megacity (10M+)';
  if (pop >= 3_000_000) return 'Major metropolis (3M–10M)';
  if (pop >= 1_000_000) return 'Large city (1M–3M)';
  if (pop >= 300_000) return 'Mid-sized city (300k–1M)';
  if (pop >= 80_000) return 'Regional city (80k–300k)';
  return 'Small city / outpost (< 80k)';
}

function latitudeBand(lat: number): string {
  const abs = Math.abs(lat);
  if (abs >= 60) return 'Subpolar / Polar latitude';
  if (abs >= 38) return 'Mid-to-high latitude';
  if (abs >= 23.5) return 'Subtropical / temperate latitude';
  return 'Tropical latitude';
}

/**
 * Escalating 7-step hint ladder (tuned for fairness on Guess 7):
 *  1 (start)         : Mystery Teyvat Sky scene only (element + atmosphere, no coords/name)
 *  2 (after guess 1) : Temperature, feels-like & relative humidity
 *  3 (after guess 2) : Local time of day, Hemisphere & latitude band
 *  4 (after guess 3) : Continent
 *  5 (after guess 4) : Climate zone & population bracket
 *  6 (after guess 5) : Primary language & ISO country code
 *  7 (after guess 6) : First letter of the city (+ length) & full country name
 */
export function buildHintLadder(
  puzzle: SkyguessrPuzzle,
  city: CuratedCity,
  units: UnitSystem
): SkyguessrHint[] {
  const elemMeta = ELEMENTS_LORE[puzzle.element];
  const hemi = city.lat >= 0 ? 'Northern Hemisphere' : 'Southern Hemisphere';
  const letterCount = city.name.replace(/\s+/g, '').length;
  const firstLetter = city.name.trim().charAt(0).toUpperCase();

  return [
    {
      step: 1,
      unlocksAfterGuesses: 0,
      elementId: 'hydro',
      label: 'I · Sky Observation',
      value: `${elemMeta.name} sky (${elemMeta.nation}) · ${puzzle.conditions}${
        puzzle.reaction ? ` · Reaction: ${puzzle.reaction}` : ''
      }`,
      lockedText: 'Active from start',
    },
    {
      step: 2,
      unlocksAfterGuesses: 1,
      elementId: 'anemo',
      label: 'II · Temperature & Humidity',
      value: `${formatTemp(puzzle.tempC, units)} (feels ${formatTemp(
        puzzle.apparentTempC,
        units
      )}) · ${puzzle.humidity}% RH · Wind ${formatWind(puzzle.windKmh, units)}`,
      lockedText: 'Unlocks after Guess 1',
    },
    {
      step: 3,
      unlocksAfterGuesses: 2,
      elementId: 'geo',
      label: 'III · Local Hour & Hemisphere',
      value: `${puzzle.localTime} local (${puzzle.isDay ? 'Daylight' : 'Night'}) · ${hemi} · ${latitudeBand(
        city.lat
      )}`,
      lockedText: 'Unlocks after Guess 2',
    },
    {
      step: 4,
      unlocksAfterGuesses: 3,
      elementId: 'electro',
      label: 'IV · Continent',
      value: city.continent,
      lockedText: 'Unlocks after Guess 3',
    },
    {
      step: 5,
      unlocksAfterGuesses: 4,
      elementId: 'dendro',
      label: 'V · Climate & Population',
      value: `${city.climateZone} · ${formatPopulationBracket(city.population)}`,
      lockedText: 'Unlocks after Guess 4',
    },
    {
      step: 6,
      unlocksAfterGuesses: 5,
      elementId: 'pyro',
      label: 'VI · Language & Country Code',
      value: `Primary language: ${city.primaryLanguage} · Territory code: ${city.countryCode}`,
      lockedText: 'Unlocks after Guess 5',
    },
    {
      step: 7,
      unlocksAfterGuesses: 6,
      elementId: 'cryo',
      label: 'VII · Final Clue (Initial & Country)',
      value: `Starts with "${firstLetter}" (${letterCount} letters) · Country: ${city.country}`,
      lockedText: 'Final clue unlocks after Guess 6',
    },
  ];
}

/**
 * Accessible screen-reader plain-language scene summary.
 * Strictly spoiler-free: NEVER reveals city, country, continent, or locked numeric hints.
 */
export function buildMysterySceneDescription(puzzle: SkyguessrPuzzle): string {
  const elemMeta = ELEMENTS_LORE[puzzle.element];
  const lightLabel = puzzle.isDay ? 'daytime' : 'nighttime';
  const precipNote =
    puzzle.snowCm > 0
      ? 'falling snow'
      : puzzle.precipMm > 0.2
      ? 'visible rainfall streaks'
      : 'no active precipitation';
  const cloudNote =
    puzzle.clouds >= 75
      ? 'heavy cloud cover'
      : puzzle.clouds >= 35
      ? 'broken clouds'
      : 'mostly clear sky';
  const windNote =
    puzzle.windKmh >= 32
      ? 'strong drifting gusts'
      : puzzle.windKmh >= 16
      ? 'a steady breeze'
      : 'calm air';

  return `Mystery sky scene mapped to ${elemMeta.name} (${elemMeta.nation}) under ${lightLabel} lighting. Atmospheric visuals show ${puzzle.conditions.toLowerCase()}, ${cloudNote}, ${precipNote}, and ${windNote}${
    puzzle.reaction ? `, with a ${puzzle.reaction} elemental reaction` : ''
  }.`;
}

/** Returns YYYY-MM-DD in strict UTC so Daily Puzzles roll over globally at 00:00 UTC */
export function getUtcDateKey(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/** Deterministic daily puzzle index & display number from UTC date */
export function getDailyPuzzleSelector(
  epochDateUtc: string,
  totalPuzzles: number,
  now = new Date()
): { dateKey: string; puzzleNumber: number; index: number } {
  const dateKey = getUtcDateKey(now);
  const epochMs = Date.parse(`${epochDateUtc}T00:00:00Z`);
  const todayMs = Date.parse(`${dateKey}T00:00:00Z`);
  const rawDays = Math.floor((todayMs - epochMs) / 86400000);
  const safeDays = Number.isFinite(rawDays) ? rawDays : 0;
  const wrappedIndex = ((safeDays % totalPuzzles) + totalPuzzles) % totalPuzzles;
  const displayNumber = safeDays >= 0 ? safeDays + 1 : wrappedIndex + 1;
  return { dateKey, puzzleNumber: displayNumber, index: wrappedIndex };
}

/** Live HH:MM:SS countdown until the next 00:00 UTC rollover */
export function formatCountdownToUtcMidnight(now = new Date()): string {
  const nextMidnight = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1,
    0,
    0,
    0
  );
  const diffSec = Math.max(0, Math.floor((nextMidnight - now.getTime()) / 1000));
  const hh = String(Math.floor(diffSec / 3600)).padStart(2, '0');
  const mm = String(Math.floor((diffSec % 3600) / 60)).padStart(2, '0');
  const ss = String(diffSec % 60).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

const ELEMENT_SHARE_SHORT: Record<ElementId, string> = {
  hydro: 'HYD',
  anemo: 'ANE',
  geo: 'GEO',
  electro: 'ELE',
  dendro: 'DEN',
  pyro: 'PYR',
  cryo: 'CRY',
};

const PROXIMITY_SHARE_BLOCK: Record<ProximityTier, string> = {
  bullseye: '🟩',
  scorching: '🟧',
  warm: '🟨',
  cool: '🟦',
  distant: '⬛',
};

/** Spoiler-free clipboard share text (never mentions the mystery city or country) */
export function buildShareText(opts: {
  mode: 'daily' | 'endless';
  puzzleNumber: number;
  dateKey: string;
  element: ElementId;
  guesses: SkyguessrGuess[];
  won: boolean;
  units: UnitSystem;
}): string {
  const { mode, puzzleNumber, dateKey, element, guesses, won, units } = opts;
  const header =
    mode === 'daily'
      ? `Teyvat Weather · Skyguessr #${puzzleNumber} (${dateKey} UTC)`
      : `Teyvat Weather · Skyguessr Endless`;
  const score = won ? `${guesses.length}/${MAX_GUESSES}` : `X/${MAX_GUESSES}`;
  const elemName = ELEMENTS_LORE[element].name;

  const glyphRow = GUESS_ELEMENTS.map((_, idx) => {
    const g = guesses[idx];
    if (!g) return '⬜';
    return PROXIMITY_SHARE_BLOCK[g.proximity];
  }).join('');

  const detailLines = guesses.map((g) => {
    const tag = ELEMENT_SHARE_SHORT[g.elementGlyph];
    const block = PROXIMITY_SHARE_BLOCK[g.proximity];
    if (g.isCorrect) return `${block} ${tag} · ✦ Exact Sky!`;
    return `${block} ${tag} · ${formatDistance(g.distanceKm, units)} ${g.compassArrow} ${g.compassLabel}`;
  });

  return [
    `${header} — ${score} (${elemName})`,
    glyphRow,
    ...detailLines,
    `Play: https://ozuu-7.github.io/TeyvatWeather/#/skyguessr`,
  ].join('\n');
}
