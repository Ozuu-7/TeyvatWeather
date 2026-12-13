import { CITY_BY_ID } from '@/shared/data/cities';
import { loadWayfinderSnapshot, type SnapshotCityReading } from '@/modules/wayfinder/snapshotService';
import type { SkyguessrDifficulty, SkyguessrPuzzle, SkyguessrPuzzleBank } from './skyguessrEngine';

const PUZZLE_BANK_CACHE_KEY = 'teyvat-weather:skyguessr-bank:v1';

function saveBankCache(bank: SkyguessrPuzzleBank): void {
  try {
    localStorage.setItem(PUZZLE_BANK_CACHE_KEY, JSON.stringify(bank));
  } catch {
    // ignore storage quota errors
  }
}

function readBankCache(): SkyguessrPuzzleBank | null {
  try {
    const raw = localStorage.getItem(PUZZLE_BANK_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SkyguessrPuzzleBank;
    if (!parsed || !Array.isArray(parsed.puzzles) || parsed.puzzles.length === 0) return null;
    return parsed;
  } catch {
    return null;
  }
}

function difficultyOfPopulation(pop: number): SkyguessrDifficulty {
  if (pop >= 2_500_000) return 'standard';
  if (pop >= 450_000) return 'traveler';
  return 'archivist';
}

/**
 * Loads the pre-generated static 366-puzzle historical bank with ZERO live Open-Meteo calls.
 */
export async function loadPuzzleBank(): Promise<SkyguessrPuzzleBank> {
  const base = import.meta.env.BASE_URL || './';
  const url = `${base}data/puzzles.json`;

  try {
    const res = await fetch(url, { cache: 'no-cache' });
    if (res.ok) {
      const bank = (await res.json()) as SkyguessrPuzzleBank;
      if (bank && Array.isArray(bank.puzzles) && bank.puzzles.length > 0) {
        saveBankCache(bank);
        return bank;
      }
    }
  } catch {
    // Fall through to cached copy
  }

  const cached = readBankCache();
  if (cached) return cached;

  throw new Error('PUZZLE_BANK_UNAVAILABLE');
}

/**
 * Converts the static Wayfinder snapshot into Endless-mode Skyguessr puzzles
 * with ZERO live weather API calls.
 */
export async function loadSnapshotEndlessPool(): Promise<{
  puzzles: SkyguessrPuzzle[];
  generatedAt: string;
}> {
  const { snapshot } = await loadWayfinderSnapshot();
  const dateStr = snapshot.generatedAt.slice(0, 10);

  const puzzles: SkyguessrPuzzle[] = snapshot.cities
    .filter((entry: SnapshotCityReading) => Boolean(CITY_BY_ID[entry.id]))
    .map((entry: SnapshotCityReading, idx: number) => {
      const city = CITY_BY_ID[entry.id];
      const isSnow =
        (entry.wmo >= 71 && entry.wmo <= 77) || entry.wmo === 85 || entry.wmo === 86;
      return {
        puzzleNumber: idx + 1,
        cityId: entry.id,
        observedDate: dateStr,
        localTime: entry.localTime,
        isDay: entry.isDay,
        element: entry.element,
        secondary: entry.secondary,
        reaction: entry.reaction,
        tempC: entry.tempC,
        apparentTempC: entry.tempC,
        humidity: entry.humidity,
        windKmh: entry.windKmh,
        clouds: entry.wmo === 0 ? 5 : entry.wmo === 1 ? 22 : entry.wmo === 2 ? 52 : 85,
        precipMm: entry.precipMm,
        snowCm: isSnow ? Math.max(0.5, entry.precipMm * 0.4) : 0,
        wmo: entry.wmo,
        conditions: entry.conditions,
        difficulty: difficultyOfPopulation(city.population),
        sourceLabel: 'live-snapshot',
      };
    });

  return { puzzles, generatedAt: snapshot.generatedAt };
}
