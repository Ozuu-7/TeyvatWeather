import { create } from 'zustand';
import type { GeoLocation, RouteName, TeyvatReading, TimePhase, UnitSystem, WeatherBundle } from '../types';
import {
  PRESET_LOCATIONS,
  buildGracefulFallback,
  fetchOpenMeteoWeather,
  requestBrowserGeolocation,
} from '../services/openMeteo';
import { mapWeatherToTeyvat } from '../engine/weatherMapper';

const STORAGE_FAVS = 'teyvat-weather:favorites:v1';
const STORAGE_UNITS = 'teyvat-weather:units:v1';
const STORAGE_LAST_LOC = 'teyvat-weather:last-location:v1';

function loadJson<T>(key: string, legacyKey: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key) ?? localStorage.getItem(legacyKey);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors
  }
}

interface AlmanacState {
  route: RouteName;
  location: GeoLocation;
  favorites: GeoLocation[];
  units: UnitSystem;
  weather: WeatherBundle | null;
  reading: TeyvatReading | null;
  loading: boolean;
  errorBanner: string | null;
  geoStatus: 'idle' | 'requesting' | 'denied' | 'granted';
  searchOpen: boolean;
  timeOverride: TimePhase | null;
  fastTravelCity: { name: string; country: string; element: string } | null;

  setRoute: (r: RouteName) => void;
  setSearchOpen: (open: boolean) => void;
  toggleUnits: () => void;
  setTimeOverride: (phase: TimePhase | null) => void;
  selectLocation: (loc: GeoLocation, forceRefresh?: boolean) => Promise<void>;
  fastTravelToCity: (loc: GeoLocation, elementLabel: string) => Promise<void>;
  toggleFavorite: (loc: GeoLocation) => void;
  useMyLocation: () => Promise<void>;
  init: () => Promise<void>;
}

const initialLocation = loadJson<GeoLocation>(STORAGE_LAST_LOC, 'teyvat-almanac:last-location:v1', PRESET_LOCATIONS[0]);
const initialFavorites = loadJson<GeoLocation[]>(STORAGE_FAVS, 'teyvat-almanac:favorites:v1', [
  PRESET_LOCATIONS[0],
  PRESET_LOCATIONS[1],
  PRESET_LOCATIONS[2],
]);
const initialUnits = loadJson<UnitSystem>(STORAGE_UNITS, 'teyvat-almanac:units:v1', 'metric');

export const useAlmanacStore = create<AlmanacState>((set, get) => ({
  route: 'weather',
  location: initialLocation,
  favorites: initialFavorites,
  units: initialUnits,
  weather: null,
  reading: null,
  loading: true,
  errorBanner: null,
  geoStatus: 'idle',
  searchOpen: false,
  timeOverride: null,
  fastTravelCity: null,

  setRoute: (route) => {
    window.location.hash = route === 'weather' ? '#/' : `#/${route}`;
    set({ route });
    if (route === 'weather' && !get().weather) {
      void get().selectLocation(get().location);
    }
  },

  setSearchOpen: (searchOpen) => set({ searchOpen }),

  toggleUnits: () => {
    const next: UnitSystem = get().units === 'metric' ? 'imperial' : 'metric';
    saveJson(STORAGE_UNITS, next);
    set({ units: next });
  },

  setTimeOverride: (timeOverride) => set({ timeOverride }),

  toggleFavorite: (loc) => {
    const current = get().favorites;
    const exists = current.some((f) => f.id === loc.id || (f.name === loc.name && f.country === loc.country));
    const next = exists
      ? current.filter((f) => !(f.id === loc.id || (f.name === loc.name && f.country === loc.country)))
      : [loc, ...current].slice(0, 8);
    saveJson(STORAGE_FAVS, next);
    set({ favorites: next });
  },

  selectLocation: async (loc, forceRefresh = false) => {
    saveJson(STORAGE_LAST_LOC, loc);
    set({ location: loc, loading: true, errorBanner: null, searchOpen: false });
    try {
      const bundle = await fetchOpenMeteoWeather(loc, forceRefresh);
      const reading = mapWeatherToTeyvat(bundle.current, bundle.daily[0]);
      set({ weather: bundle, reading, loading: false, errorBanner: null });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'NETWORK_ERROR';
      const fallback = buildGracefulFallback(loc);
      const reading = mapWeatherToTeyvat(fallback.current, fallback.daily[0]);
      set({
        weather: fallback,
        reading,
        loading: false,
        errorBanner:
          msg === 'RATE_LIMIT'
            ? 'Open-Meteo daily rate limit reached — showing archival Hydro baseline.'
            : 'Unable to reach Open-Meteo right now — showing offline Fontaine observation sample.',
      });
    }
  },

  useMyLocation: async () => {
    set({ geoStatus: 'requesting' });
    try {
      const loc = await requestBrowserGeolocation();
      set({ geoStatus: 'granted' });
      await get().selectLocation(loc, true);
    } catch {
      set({
        geoStatus: 'denied',
        errorBanner: 'Location access declined or unavailable — search any city above instead.',
      });
    }
  },

  fastTravelToCity: async (loc, elementLabel) => {
    const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      get().setRoute('weather');
      await get().selectLocation(loc);
      return;
    }
    set({ fastTravelCity: { name: loc.name, country: loc.country, element: elementLabel } });
    const fetchPromise = get().selectLocation(loc);
    await new Promise((r) => window.setTimeout(r, 420));
    get().setRoute('weather');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    await Promise.all([fetchPromise, new Promise((r) => window.setTimeout(r, 340))]);
    set({ fastTravelCity: null });
  },

  init: async () => {
    const hash = window.location.hash.replace(/^#\/?/, '');
    if (hash === 'wayfinder' || hash === 'skyguessr' || hash === 'credits') {
      set({ route: hash, loading: false });
      return;
    }
    await get().selectLocation(get().location);
  },
}));
