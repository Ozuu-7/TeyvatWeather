import React, { useEffect, useRef, useState } from 'react';
import type { GeoLocation } from '../types';
import { PRESET_LOCATIONS, searchOpenMeteoCities } from '../services/openMeteo';
import { useAlmanacStore } from '../state/useAlmanacStore';
import { ArrowNE } from '@/shared/components/AlmanacArt';

export const CitySearchModal: React.FC = () => {
  const {
    searchOpen,
    setSearchOpen,
    selectLocation,
    favorites,
    toggleFavorite,
    useMyLocation,
    geoStatus,
    location,
  } = useAlmanacStore();

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GeoLocation[]>([]);
  const [searching, setSearching] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!searchOpen) return;
    setTimeout(() => inputRef.current?.focus(), 40);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSearchOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [searchOpen, setSearchOpen]);

  // Debounced Open-Meteo geocoding query (320ms)
  useEffect(() => {
    if (!searchOpen) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    const timer = window.setTimeout(async () => {
      try {
        const hits = await searchOpenMeteoCities(trimmed);
        setResults(hits);
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 320);
    return () => window.clearTimeout(timer);
  }, [query, searchOpen]);

  if (!searchOpen) return null;

  const isFav = (loc: GeoLocation) =>
    favorites.some((f) => f.id === loc.id || (f.name === loc.name && f.country === loc.country));

  return (
    <div
      className="search-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Choose Observation City"
      onClick={(e) => {
        if (e.target === e.currentTarget) setSearchOpen(false);
      }}
    >
      <div className="search-panel">
        <div className="search-panel__bar">
          <span>OBSERVATORY COORDINATES · OPEN-METEO GEOCODING</span>
          <button
            type="button"
            onClick={() => setSearchOpen(false)}
            style={{
              background: 'none',
              border: '1px solid currentColor',
              borderRadius: '999px',
              padding: '0.15rem 0.55rem',
              cursor: 'pointer',
              fontSize: '0.68rem',
            }}
          >
            ESC
          </button>
        </div>

        <div className="search-panel__body">
          <div className="search-input-wrap">
            <input
              ref={inputRef}
              type="search"
              className="search-input"
              placeholder="Search any city worldwide (e.g. Bergen, Tokyo, Reykjavík, Cairo)..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search city name"
            />
            <button
              type="button"
              className="tactile-btn tactile-btn--accent"
              onClick={useMyLocation}
              disabled={geoStatus === 'requesting'}
            >
              {geoStatus === 'requesting' ? 'Locating…' : 'Use My Sky'}
            </button>
          </div>

          {searching && (
            <p className="mono-micro" style={{ marginTop: '0.6rem' }}>
              Querying Open-Meteo Geocoding…
            </p>
          )}

          {results.length > 0 && (
            <ul className="search-results" role="listbox" aria-label="Matching cities">
              {results.map((city) => (
                <li key={city.id}>
                  <button
                    type="button"
                    className="search-result-btn"
                    onClick={() => selectLocation(city)}
                  >
                    <span>
                      <strong>{city.name}</strong>
                      <span className="mono-micro" style={{ marginLeft: '0.5rem' }}>
                        {[city.admin1, city.country].filter(Boolean).join(', ')}
                      </span>
                    </span>
                    <span className="mono-micro" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                      {city.latitude.toFixed(2)}°, {city.longitude.toFixed(2)}° <ArrowNE size={11} />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {query.trim().length >= 2 && !searching && results.length === 0 && (
            <p className="mono-micro" style={{ marginTop: '0.7rem' }}>
              No matching cities found for “{query}”. Try a broader city name.
            </p>
          )}

          {/* Saved Favorite Cities */}
          {favorites.length > 0 && (
            <div style={{ marginTop: '1.1rem' }}>
              <span className="mono-micro">SAVED OBSERVATORIES (LOCAL STORAGE)</span>
              <div className="fav-chip-row">
                {favorites.map((fav) => (
                  <button
                    key={fav.id}
                    type="button"
                    className={`tactile-btn ${fav.id === location.id ? 'tactile-btn--accent' : ''}`}
                    onClick={() => selectLocation(fav)}
                  >
                    {fav.name}, {fav.countryCode || fav.country}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Preset Global Weather Contrast Cities */}
          <div style={{ marginTop: '1.1rem', paddingTop: '0.85rem', borderTop: '1px dashed var(--rule)' }}>
            <span className="mono-micro">QUICK CONTRAST STATIONS (LIVE OPEN-METEO)</span>
            <div className="fav-chip-row">
              {PRESET_LOCATIONS.map((preset) => (
                <div key={preset.id} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
                  <button
                    type="button"
                    className="tactile-btn"
                    onClick={() => selectLocation(preset)}
                  >
                    {preset.name}
                  </button>
                  <button
                    type="button"
                    className="tactile-btn"
                    style={{ padding: '0.42rem 0.52rem' }}
                    onClick={() => toggleFavorite(preset)}
                    title={isFav(preset) ? 'Remove from saved' : 'Save observatory'}
                    aria-label={isFav(preset) ? `Remove ${preset.name} from favorites` : `Save ${preset.name}`}
                  >
                    {isFav(preset) ? '★' : '☆'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
