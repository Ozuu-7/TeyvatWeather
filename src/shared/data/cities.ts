import rawCities from '../../../data/cities.json';

export interface CuratedCity {
  id: string;
  name: string;
  country: string;
  countryCode: string;
  continent: 'Europe' | 'Asia' | 'North America' | 'South America' | 'Africa' | 'Oceania';
  lat: number;
  lon: number;
  timezone: string;
  population: number;
  climateZone: string;
  primaryLanguage: string;
}

export const CURATED_CITIES: CuratedCity[] = rawCities as CuratedCity[];

export const CITY_BY_ID: Record<string, CuratedCity> = Object.fromEntries(
  CURATED_CITIES.map((c) => [c.id, c])
);
