export type ElementId =
  | 'hydro'
  | 'electro'
  | 'cryo'
  | 'pyro'
  | 'anemo'
  | 'dendro'
  | 'geo';

export type TimePhase = 'day' | 'twilight' | 'night';

export type UnitSystem = 'metric' | 'imperial';

export type RouteName = 'weather' | 'wayfinder' | 'skyguessr' | 'credits';

export interface GeoLocation {
  id: string;
  name: string;
  admin1?: string;
  country: string;
  countryCode?: string;
  latitude: number;
  longitude: number;
  timezone?: string;
}

export interface CurrentWeather {
  time: string;
  temperatureC: number;
  apparentTempC: number;
  humidityPct: number;
  isDay: boolean;
  precipitationMm: number;
  rainMm: number;
  showersMm: number;
  snowfallCm: number;
  weatherCode: number;
  cloudCoverPct: number;
  surfacePressureHpa: number;
  windSpeedKmh: number;
  windDirectionDeg: number;
  windGustsKmh: number;
  visibilityM: number;
  uvIndex: number;
  precipProbPct: number;
}

export interface DailyForecast {
  date: string;
  weatherCode: number;
  tempMaxC: number;
  tempMinC: number;
  sunrise: string;
  sunset: string;
  uvIndexMax: number;
  precipitationSumMm: number;
  rainSumMm: number;
  snowfallSumCm: number;
  precipProbMaxPct: number;
  windSpeedMaxKmh: number;
  windDirectionDominantDeg: number;
}

export interface WeatherBundle {
  location: GeoLocation;
  timezone: string;
  utcOffsetSeconds: number;
  fetchedAt: number;
  fromCache: boolean;
  isFallback?: boolean;
  current: CurrentWeather;
  daily: DailyForecast[];
}

export interface MoonInfo {
  /** 0 = New Moon, 0.5 = Full Moon, 1 = New Moon */
  phase: number;
  illuminationPct: number;
  label: string;
}

export interface SolarInfo {
  /** -1 = midnight, 0 = horizon, +1 = solar noon */
  elevation: number;
  phase: TimePhase;
  daylightProgress: number;
  sunriseLabel: string;
  sunsetLabel: string;
  localTimeLabel: string;
}

export interface ElementalReactionResult {
  name: string;
  pair: [ElementId, ElementId];
  weatherReason: string;
}

export interface TeyvatReading {
  dominant: ElementId;
  secondary: ElementId | null;
  reaction: ElementalReactionResult | null;
  scores: Record<ElementId, number>;
  wmoLabel: string;
  plainSummary: string;
  rationale: string;
  solar: SolarInfo;
  moon: MoonInfo;
}

export interface ElementMeta {
  id: ElementId;
  name: string;
  nation: string;
  epithet: string;
  archonOrSovereign: string;
  ideal: string;
  gemstone: string;
  loreHeadline: string;
  loreBody: string;
  loreQuote: string;
  loreAttribution: string;
  almanacMarginNote: string;
  sourceLabel: string;
  sourceUrl: string;
  sceneImageUrl: string;
  sceneLandmark: string;
  sceneCredit: string;
  sliceSceneReady: boolean;
}
