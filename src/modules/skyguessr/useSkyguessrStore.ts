import { create } from 'zustand';
import { CITY_BY_ID } from '@/shared/data/cities';
import {
  MAX_GUESSES,
  evaluateGuess,
  getDailyPuzzleSelector,
  type SkyguessrGuess,
  type SkyguessrPuzzle,
  type SkyguessrPuzzleBank,
} from './skyguessrEngine';
import { loadPuzzleBank, loadSnapshotEndlessPool } from './puzzleService';

export type SkyguessrMode = 'daily' | 'endless';
export type EndlessPoolSource = 'bank' | 'live-snapshot';
export type RoundStatus = 'playing' | 'won' | 'lost';

export interface SkyguessrStats {
  played: number;
  won: number;
  currentStreak: number;
  maxStreak: number;
  lastCompletedDateKey: string | null;
  lastWonDateKey: string | null;
  distribution: [number, number, number, number, number, number, number];
  endlessPlayed: number;
  endlessWon: number;
  endlessStreak: number;
  endlessBestStreak: number;
}

interface DailySaveState {
  dateKey: string;
  puzzleNumber: number;
  cityId: string;
  guesses: SkyguessrGuess[];
  status: RoundStatus;
}

const STORAGE_STATS = 'teyvat-weather:skyguessr:stats:v1';
const STORAGE_DAILY = 'teyvat-weather:skyguessr:daily:v1';
const STORAGE_TUTORIAL = 'teyvat-weather:skyguessr:tutorial-seen:v1';

const DEFAULT_STATS: SkyguessrStats = {
  played: 0,
  won: 0,
  currentStreak: 0,
  maxStreak: 0,
  lastCompletedDateKey: null,
  lastWonDateKey: null,
  distribution: [0, 0, 0, 0, 0, 0, 0],
  endlessPlayed: 0,
  endlessWon: 0,
  endlessStreak: 0,
  endlessBestStreak: 0,
};

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

function daysBetweenUtcKeys(prevKey: string | null, currKey: string): number {
  if (!prevKey) return 999;
  const a = Date.parse(`${prevKey}T00:00:00Z`);
  const b = Date.parse(`${currKey}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 999;
  return Math.round((b - a) / 86400000);
}

function pickRandomEndlessPuzzle(
  pool: SkyguessrPuzzle[],
  recentCityIds: string[]
): SkyguessrPuzzle | null {
  if (!pool.length) return null;
  const recentSet = new Set(recentCityIds.slice(-18));
  const fresh = pool.filter((p) => !recentSet.has(p.cityId));
  const source = fresh.length > 0 ? fresh : pool;
  const idx = Math.floor(Math.random() * source.length);
  return source[idx];
}

interface SkyguessrStoreState {
  initialized: boolean;
  loading: boolean;
  error: string | null;

  bank: SkyguessrPuzzleBank | null;
  snapshotPool: SkyguessrPuzzle[];
  snapshotGeneratedAt: string | null;

  mode: SkyguessrMode;
  endlessSource: EndlessPoolSource;

  // Daily round state
  dailyDateKey: string;
  dailyPuzzleNumber: number;
  dailyPuzzle: SkyguessrPuzzle | null;
  dailyGuesses: SkyguessrGuess[];
  dailyStatus: RoundStatus;

  // Endless round state
  endlessRoundCount: number;
  endlessPuzzle: SkyguessrPuzzle | null;
  endlessGuesses: SkyguessrGuess[];
  endlessStatus: RoundStatus;
  recentEndlessCityIds: string[];

  stats: SkyguessrStats;
  tutorialOpen: boolean;

  init: () => Promise<void>;
  setMode: (mode: SkyguessrMode) => void;
  setEndlessSource: (source: EndlessPoolSource) => void;
  startNewEndlessRound: (overrideSource?: EndlessPoolSource) => void;
  submitGuess: (cityId: string) => { ok: boolean; reason?: string };
  setTutorialOpen: (open: boolean) => void;
  dismissTutorial: () => void;
}

export const useSkyguessrStore = create<SkyguessrStoreState>((set, get) => ({
  initialized: false,
  loading: false,
  error: null,

  bank: null,
  snapshotPool: [],
  snapshotGeneratedAt: null,

  mode: 'daily',
  endlessSource: 'bank',

  dailyDateKey: '',
  dailyPuzzleNumber: 1,
  dailyPuzzle: null,
  dailyGuesses: [],
  dailyStatus: 'playing',

  endlessRoundCount: 1,
  endlessPuzzle: null,
  endlessGuesses: [],
  endlessStatus: 'playing',
  recentEndlessCityIds: [],

  stats: loadJson<SkyguessrStats>(STORAGE_STATS, DEFAULT_STATS),
  tutorialOpen: !loadJson<boolean>(STORAGE_TUTORIAL, false),

  init: async () => {
    if (get().initialized || get().loading) return;
    set({ loading: true, error: null });

    try {
      const [bank, snapRes] = await Promise.all([
        loadPuzzleBank(),
        loadSnapshotEndlessPool().catch(() => ({ puzzles: [] as SkyguessrPuzzle[], generatedAt: '' })),
      ]);

      const sel = getDailyPuzzleSelector(bank.epochDateUtc, bank.puzzles.length);
      const dailyPuzzle = bank.puzzles[sel.index];

      // Restore today's daily progress if it matches the current UTC date & city
      const savedDaily = loadJson<DailySaveState | null>(STORAGE_DAILY, null);
      let dailyGuesses: SkyguessrGuess[] = [];
      let dailyStatus: RoundStatus = 'playing';

      if (
        savedDaily &&
        savedDaily.dateKey === sel.dateKey &&
        savedDaily.cityId === dailyPuzzle.cityId
      ) {
        dailyGuesses = Array.isArray(savedDaily.guesses) ? savedDaily.guesses : [];
        dailyStatus = savedDaily.status ?? 'playing';
      }

      const initialEndless = pickRandomEndlessPuzzle(bank.puzzles, [dailyPuzzle.cityId]);

      set({
        initialized: true,
        loading: false,
        error: null,
        bank,
        snapshotPool: snapRes.puzzles,
        snapshotGeneratedAt: snapRes.generatedAt || null,
        dailyDateKey: sel.dateKey,
        dailyPuzzleNumber: sel.puzzleNumber,
        dailyPuzzle,
        dailyGuesses,
        dailyStatus,
        endlessPuzzle: initialEndless,
        endlessGuesses: [],
        endlessStatus: 'playing',
        recentEndlessCityIds: initialEndless ? [initialEndless.cityId] : [],
      });
    } catch {
      set({
        loading: false,
        error: 'Unable to load the static Skyguessr puzzle bank. Please reload the page.',
      });
    }
  },

  setMode: (mode) => {
    set({ mode });
    if (mode === 'endless' && !get().endlessPuzzle) {
      get().startNewEndlessRound();
    }
  },

  setEndlessSource: (source) => {
    set({ endlessSource: source });
    get().startNewEndlessRound(source);
  },

  startNewEndlessRound: (overrideSource) => {
    const state = get();
    const src = overrideSource ?? state.endlessSource;
    const pool =
      src === 'live-snapshot' && state.snapshotPool.length > 0
        ? state.snapshotPool
        : state.bank?.puzzles ?? [];
    const next = pickRandomEndlessPuzzle(pool, state.recentEndlessCityIds);
    if (!next) return;
    set({
      endlessPuzzle: next,
      endlessGuesses: [],
      endlessStatus: 'playing',
      endlessRoundCount: state.endlessRoundCount + 1,
      recentEndlessCityIds: [...state.recentEndlessCityIds.slice(-24), next.cityId],
    });
  },

  submitGuess: (cityId) => {
    const state = get();
    const guessCity = CITY_BY_ID[cityId];
    if (!guessCity) return { ok: false, reason: 'Choose a city from the autocomplete list.' };

    const isDaily = state.mode === 'daily';
    const puzzle = isDaily ? state.dailyPuzzle : state.endlessPuzzle;
    const guesses = isDaily ? state.dailyGuesses : state.endlessGuesses;
    const status = isDaily ? state.dailyStatus : state.endlessStatus;

    if (!puzzle || status !== 'playing') {
      return { ok: false, reason: 'This round is already complete.' };
    }
    if (guesses.some((g) => g.cityId === cityId)) {
      return { ok: false, reason: `You already guessed ${guessCity.name}.` };
    }
    const targetCity = CITY_BY_ID[puzzle.cityId];
    if (!targetCity) return { ok: false, reason: 'Puzzle city missing from dataset.' };

    const nextGuess = evaluateGuess(guessCity, targetCity, guesses.length + 1);
    const nextGuesses = [...guesses, nextGuess];
    const nextStatus: RoundStatus = nextGuess.isCorrect
      ? 'won'
      : nextGuesses.length >= MAX_GUESSES
      ? 'lost'
      : 'playing';

    let nextStats = { ...state.stats, distribution: [...state.stats.distribution] as SkyguessrStats['distribution'] };

    if (isDaily) {
      saveJson(STORAGE_DAILY, {
        dateKey: state.dailyDateKey,
        puzzleNumber: state.dailyPuzzleNumber,
        cityId: puzzle.cityId,
        guesses: nextGuesses,
        status: nextStatus,
      } satisfies DailySaveState);

      if (nextStatus !== 'playing' && nextStats.lastCompletedDateKey !== state.dailyDateKey) {
        nextStats.played += 1;
        nextStats.lastCompletedDateKey = state.dailyDateKey;
        if (nextStatus === 'won') {
          nextStats.won += 1;
          const gap = daysBetweenUtcKeys(nextStats.lastWonDateKey, state.dailyDateKey);
          nextStats.currentStreak = gap === 1 ? nextStats.currentStreak + 1 : 1;
          nextStats.maxStreak = Math.max(nextStats.maxStreak, nextStats.currentStreak);
          nextStats.lastWonDateKey = state.dailyDateKey;
          const idx = Math.min(6, Math.max(0, nextGuesses.length - 1));
          nextStats.distribution[idx] += 1;
        } else {
          nextStats.currentStreak = 0;
        }
        saveJson(STORAGE_STATS, nextStats);
      }

      set({
        dailyGuesses: nextGuesses,
        dailyStatus: nextStatus,
        stats: nextStats,
      });
    } else {
      if (nextStatus !== 'playing') {
        nextStats.endlessPlayed += 1;
        if (nextStatus === 'won') {
          nextStats.endlessWon += 1;
          nextStats.endlessStreak += 1;
          nextStats.endlessBestStreak = Math.max(
            nextStats.endlessBestStreak,
            nextStats.endlessStreak
          );
        } else {
          nextStats.endlessStreak = 0;
        }
        saveJson(STORAGE_STATS, nextStats);
      }

      set({
        endlessGuesses: nextGuesses,
        endlessStatus: nextStatus,
        stats: nextStats,
      });
    }

    return { ok: true };
  },

  setTutorialOpen: (open) => set({ tutorialOpen: open }),

  dismissTutorial: () => {
    saveJson(STORAGE_TUTORIAL, true);
    set({ tutorialOpen: false });
  },
}));
