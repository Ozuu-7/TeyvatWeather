import type { ElementId } from '@/modules/almanac/types';

export interface SnapshotCityReading {
  id: string;
  element: ElementId;
  secondary: ElementId | null;
  reaction: string | null;
  scores: Record<ElementId, number>;
  tempC: number;
  humidity: number;
  windKmh: number;
  precipMm: number;
  wmo: number;
  conditions: string;
  isDay: boolean;
  localTime: string;
}

export interface WayfinderSnapshot {
  schemaVersion: number;
  generatedAt: string;
  attribution: string;
  cityCount: number;
  apiBudget: {
    httpRequests: number;
    variablesPerCity: number;
    weightedCallsThisRun: number;
    estimatedDailyCalls: number;
    estimatedMonthlyCalls: number;
    freeDailyLimitPct: number;
  };
  counts: Record<ElementId, number>;
  cities: SnapshotCityReading[];
}

export interface SnapshotLoadResult {
  snapshot: WayfinderSnapshot;
  source: 'remote-data-branch' | 'bundled-static' | 'local-cache';
}

const SNAPSHOT_CACHE_KEY = 'teyvat-weather:wayfinder-snapshot:v1';

function saveSnapshotCache(snap: WayfinderSnapshot): void {
  try {
    localStorage.setItem(SNAPSHOT_CACHE_KEY, JSON.stringify(snap));
  } catch {
    // ignore quota errors
  }
}

export function readSnapshotCache(): WayfinderSnapshot | null {
  try {
    const raw = localStorage.getItem(SNAPSHOT_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WayfinderSnapshot;
    if (!parsed || !Array.isArray(parsed.cities)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function formatSnapshotAge(iso: string): string {
  const diffMs = Math.max(0, Date.now() - new Date(iso).getTime());
  const mins = Math.floor(diffMs / 60000);
  if (mins < 2) return 'updated just now';
  if (mins < 60) return `updated ${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs === 1) return 'updated 1 hour ago';
  if (hrs < 48) return `updated ${hrs} hours ago`;
  const days = Math.floor(hrs / 24);
  return `updated ${days} days ago`;
}

/**
 * Loads the pre-computed static Wayfinder snapshot with ZERO Open-Meteo calls.
 * Priority:
 *  1. Configured VITE_SNAPSHOT_URL (GitHub Pages data branch, CORS-enabled)
 *  2. Local bundled ./data/snapshot.json
 *  3. Last cached localStorage copy
 */
export async function loadWayfinderSnapshot(): Promise<SnapshotLoadResult> {
  const remoteUrl = (import.meta.env.VITE_SNAPSHOT_URL || '').trim();
  const base = import.meta.env.BASE_URL || './';
  const localUrl = `${base}data/snapshot.json`;

  if (remoteUrl) {
    try {
      const res = await fetch(remoteUrl, { mode: 'cors', cache: 'no-cache' });
      if (res.ok) {
        const snap = (await res.json()) as WayfinderSnapshot;
        if (snap && Array.isArray(snap.cities) && snap.cities.length > 0) {
          saveSnapshotCache(snap);
          return { snapshot: snap, source: 'remote-data-branch' };
        }
      }
    } catch {
      // Fall through gracefully to bundled snapshot / localStorage cache
    }
  }

  try {
    const res = await fetch(localUrl, { cache: 'no-cache' });
    if (res.ok) {
      const snap = (await res.json()) as WayfinderSnapshot;
      if (snap && Array.isArray(snap.cities) && snap.cities.length > 0) {
        saveSnapshotCache(snap);
        return { snapshot: snap, source: 'bundled-static' };
      }
    }
  } catch {
    // Fall through to cached copy
  }

  const cached = readSnapshotCache();
  if (cached) {
    return { snapshot: cached, source: 'local-cache' };
  }

  throw new Error('SNAPSHOT_UNAVAILABLE');
}
