import React, { useEffect, useMemo, useState } from 'react';
import { ELEMENTS_LORE, ELEMENT_ORDER } from '@/modules/almanac/data/elementsLore';
import type { ElementId } from '@/modules/almanac/types';
import { useAlmanacStore } from '@/modules/almanac/state/useAlmanacStore';
import { CITY_BY_ID } from '@/shared/data/cities';
import {
  ArrowNE,
  ElementGlyph,
  FourPointStar,
} from '@/shared/components/AlmanacArt';
import {
  formatSnapshotAge,
  loadWayfinderSnapshot,
  type SnapshotCityReading,
  type SnapshotLoadResult,
} from './snapshotService';

function shuffleWithSeed<T>(list: T[], seed: number): T[] {
  const arr = [...list];
  let s = (seed + 1) * 2654435761;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const j = s % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function formatTemp(c: number, units: 'metric' | 'imperial'): string {
  if (units === 'imperial') return `${Math.round((c * 9) / 5 + 32)}°F`;
  return `${Math.round(c)}°C`;
}

const CARDS_PER_VIEW = 9;

export const WayfinderView: React.FC = () => {
  const { units, fastTravelToCity, reading } = useAlmanacStore();
  const [selectedEl, setSelectedEl] = useState<ElementId>(reading?.dominant ?? 'hydro');
  const [loaded, setLoaded] = useState<SnapshotLoadResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [shuffleSeed, setShuffleSeed] = useState(0);

  const fetchSnapshot = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await loadWayfinderSnapshot();
      setLoaded(res);
    } catch {
      setError('Could not load the Wayfinder weather snapshot or a cached local copy. Please try again shortly.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchSnapshot();
  }, []);

  // Tint page smoothly with selected Wayfinder element
  useEffect(() => {
    document.documentElement.setAttribute('data-element', selectedEl);
  }, [selectedEl]);

  const elemMeta = ELEMENTS_LORE[selectedEl];

  const { exactMatches, visibleCards, closestMatches } = useMemo(() => {
    if (!loaded) return { exactMatches: [] as SnapshotCityReading[], visibleCards: [] as SnapshotCityReading[], closestMatches: [] as SnapshotCityReading[] };

    const exact = loaded.snapshot.cities.filter((c) => c.element === selectedEl);
    const shuffledExact = shuffleWithSeed(exact, shuffleSeed);
    const shown = shuffledExact.slice(0, CARDS_PER_VIEW);

    // Closest runner-ups when 0 exact matches (or < 6 matches so every element has plenty to explore)
    const nonExact = loaded.snapshot.cities
      .filter((c) => c.element !== selectedEl)
      .sort((a, b) => (b.scores[selectedEl] ?? 0) - (a.scores[selectedEl] ?? 0));

    const closest = exact.length === 0 ? nonExact.slice(0, 6) : exact.length < 6 ? nonExact.slice(0, 6 - exact.length) : [];

    return {
      exactMatches: exact,
      visibleCards: shown,
      closestMatches: closest,
    };
  }, [loaded, selectedEl, shuffleSeed]);

  const handleOpenCity = (item: SnapshotCityReading) => {
    const city = CITY_BY_ID[item.id];
    if (!city) return;
    void fastTravelToCity(
      {
        id: city.id,
        name: city.name,
        country: city.country,
        countryCode: city.countryCode,
        latitude: city.lat,
        longitude: city.lon,
        timezone: city.timezone,
      },
      `${ELEMENTS_LORE[item.element].name} / ${ELEMENTS_LORE[item.element].nation}`
    );
  };

  return (
    <div className="ruled-sheet">
      {/* ── Masthead ── */}
      <header className="almanac-masthead">
        <div>
          <div className="masthead-kicker">
            <span className="mono-tag mono-tag--accent">
              <ElementGlyph element={selectedEl} size={14} />
              MODULE A · WAYFINDER
            </span>
            <span className="mono-micro">
              {loaded
                ? `${loaded.snapshot.cityCount} GLOBAL CITIES · ${formatSnapshotAge(loaded.snapshot.generatedAt).toUpperCase()}`
                : 'LOADING STATIC SNAPSHOT…'}
            </span>
            {loaded?.source === 'local-cache' && (
              <span className="mono-tag">CACHED COPY</span>
            )}
          </div>
          <h1 className="masthead-element">
            WAYFINDER <span className="masthead-element__nation">/ {elemMeta.nation}</span>
          </h1>
          <p className="mono-micro" style={{ margin: '0.45rem 0 0' }}>
            Pick any of Teyvat’s seven elements to find real cities experiencing that weather right now — zero live API calls from your browser.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="tactile-btn tactile-btn--accent"
            onClick={() => setShuffleSeed((s) => s + 1)}
            disabled={!loaded || exactMatches.length <= 1}
            title="Re-roll cities from the loaded snapshot with zero network calls"
          >
            Shuffle Cities ({exactMatches.length})
          </button>
        </div>
      </header>

      {/* ── 7-Element Filter Bar with Live City Counts ── */}
      <section className="ruled-row" aria-label="Filter cities by Teyvat element">
        <div className="ruled-cell ruled-cell--dotted">
          <div className="cell-head">
            <span className="mono-micro">SELECT AN ELEMENT · LIVE DISTRIBUTION ACROSS {loaded?.snapshot.cityCount ?? 180} CITIES</span>
            <span className="mono-micro">STATIC SNAPSHOT · ZERO VISITOR API CALLS</span>
          </div>
          <div className="wayfinder-el-strip" role="tablist" aria-label="Elements">
            {ELEMENT_ORDER.map((id) => {
              const meta = ELEMENTS_LORE[id];
              const count = loaded?.snapshot.counts[id] ?? 0;
              const active = selectedEl === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`wayfinder-el-pill ${active ? 'wayfinder-el-pill--active' : ''}`}
                  onClick={() => {
                    setSelectedEl(id);
                    setShuffleSeed(0);
                  }}
                >
                  <ElementGlyph element={id} size={16} />
                  <span>{meta.name}</span>
                  <span className="wayfinder-el-pill__count">{count}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Repeated Wide Display Divider ── */}
      <div className="band-divider" aria-hidden="true">
        <div className="band-divider__track">
          <span className="band-divider__outline">{elemMeta.name}</span>
          <FourPointStar size={14} />
          <span className="band-divider__solid">{elemMeta.nation}</span>
          <FourPointStar size={14} />
          <span className="band-divider__outline">
            {exactMatches.length} {exactMatches.length === 1 ? 'CITY' : 'CITIES'} LIVE
          </span>
          <FourPointStar size={14} />
          <span className="band-divider__solid">FAST TRAVEL READY</span>
        </div>
      </div>

      {/* ── Error / Loading / City Cards Grid ── */}
      {loading && (
        <section className="ruled-row">
          <div className="ruled-cell">
            <p className="mono-micro">Reading static Wayfinder snapshot…</p>
          </div>
        </section>
      )}

      {error && !loading && (
        <section className="ruled-row">
          <div className="ruled-cell" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
            <p className="lore-prose" style={{ margin: 0 }}>{error}</p>
            <button type="button" className="tactile-btn tactile-btn--accent" onClick={() => void fetchSnapshot()}>
              Retry Snapshot
            </button>
          </div>
        </section>
      )}

      {!loading && loaded && (
        <>
          {exactMatches.length === 0 ? (
            <section className="ruled-row">
              <div className="ruled-cell">
                <div className="cell-head">
                  <span className="mono-micro">NO DIRECT MATCHES RIGHT NOW</span>
                  <span className="mono-micro">CLOSEST ATMOSPHERIC CANDIDATES</span>
                </div>
                <p className="lore-prose" style={{ margin: 0 }}>
                  None of the {loaded.snapshot.cityCount} monitored cities currently map to <strong>{elemMeta.name} ({elemMeta.nation})</strong> as their dominant element. Below are the closest-scoring cities right now.
                </p>
              </div>
            </section>
          ) : (
            <section
              key={`${selectedEl}-${shuffleSeed}`}
              className="wayfinder-grid clip-reveal"
              aria-label={`Cities matching ${elemMeta.name}`}
            >
              {visibleCards.map((item) => {
                const city = CITY_BY_ID[item.id];
                if (!city) return null;
                return (
                  <article key={item.id} className="wayfinder-card">
                    <button
                      type="button"
                      className="wayfinder-card__btn"
                      onClick={() => handleOpenCity(item)}
                      aria-label={`Fast travel to ${city.name}, ${city.country} — ${item.conditions}, ${formatTemp(item.tempC, units)}`}
                    >
                      <div className="wayfinder-card__thumb">
                        <img
                          src={ELEMENTS_LORE[item.element].sceneImageUrl}
                          alt=""
                          loading="lazy"
                          className={`wayfinder-card__img ${item.isDay ? '' : 'wayfinder-card__img--night'}`}
                        />
                        <span className="wayfinder-card__badge">
                          {item.isDay ? 'DAY' : 'NIGHT'} · {item.localTime}
                        </span>
                        {item.reaction && (
                          <span className="wayfinder-card__reaction">{item.reaction}</span>
                        )}
                      </div>

                      <div className="wayfinder-card__body">
                        <div className="wayfinder-card__top">
                          <div>
                            <h2 className="wayfinder-card__city">{city.name}</h2>
                            <span className="mono-micro">
                              {city.country} · {city.continent}
                            </span>
                          </div>
                          <span className="wayfinder-card__temp">
                            {formatTemp(item.tempC, units)}
                          </span>
                        </div>

                        <div className="wayfinder-card__meta">
                          <span>{item.conditions}</span>
                          <span>{item.humidity}% RH · {item.windKmh} km/h</span>
                        </div>

                        <div className="wayfinder-card__foot">
                          <span className="mono-micro">{city.climateZone}</span>
                          <span className="wayfinder-card__cta">
                            Fast Travel <ArrowNE size={11} />
                          </span>
                        </div>
                      </div>
                    </button>
                  </article>
                );
              })}
            </section>
          )}

          {/* Closest-scoring runner-ups whenever exact matches are scarce or zero */}
          {closestMatches.length > 0 && (
            <>
              <div className="label-bar">
                <span>CLOSEST {elemMeta.name.toUpperCase()} CANDIDATES (HIGHEST {elemMeta.name.toUpperCase()} SCORE)</span>
                <span>CLICK ANY CITY TO FAST TRAVEL</span>
              </div>
              <section className="wayfinder-grid" aria-label={`Closest cities to ${elemMeta.name}`}>
                {closestMatches.map((item) => {
                  const city = CITY_BY_ID[item.id];
                  if (!city) return null;
                  return (
                    <article key={item.id} className="wayfinder-card">
                      <button
                        type="button"
                        className="wayfinder-card__btn"
                        onClick={() => handleOpenCity(item)}
                      >
                        <div className="wayfinder-card__thumb">
                          <img
                            src={ELEMENTS_LORE[item.element].sceneImageUrl}
                            alt=""
                            loading="lazy"
                            className={`wayfinder-card__img ${item.isDay ? '' : 'wayfinder-card__img--night'}`}
                          />
                          <span className="wayfinder-card__badge">
                            CURRENTLY {item.element.toUpperCase()} · {selectedEl.toUpperCase()} {item.scores[selectedEl] ?? 0} PTS
                          </span>
                        </div>
                        <div className="wayfinder-card__body">
                          <div className="wayfinder-card__top">
                            <div>
                              <h2 className="wayfinder-card__city">{city.name}</h2>
                              <span className="mono-micro">
                                {city.country} · {item.localTime}
                              </span>
                            </div>
                            <span className="wayfinder-card__temp">
                              {formatTemp(item.tempC, units)}
                            </span>
                          </div>
                          <div className="wayfinder-card__meta">
                            <span>{item.conditions}</span>
                            <span>{item.humidity}% RH</span>
                          </div>
                          <div className="wayfinder-card__foot">
                            <span className="mono-micro">{city.climateZone}</span>
                            <span className="wayfinder-card__cta">
                              Fast Travel <ArrowNE size={11} />
                            </span>
                          </div>
                        </div>
                      </button>
                    </article>
                  );
                })}
              </section>
            </>
          )}

          {/* Attribution & Snapshot Budget Strip */}
          <section className="ruled-row">
            <div className="ruled-cell" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
              <span className="mono-micro">
                <a href="https://open-meteo.com/" target="_blank" rel="noreferrer" style={{ color: 'var(--accent)' }}>
                  Weather data by Open-Meteo.com
                </a>{' '}
                (CC BY 4.0) · City index via{' '}
                <a href="https://www.geonames.org/" target="_blank" rel="noreferrer" style={{ color: 'var(--accent)' }}>
                  GeoNames.org
                </a>{' '}
                (CC BY 4.0)
              </span>
              <span className="mono-micro">
                SNAPSHOT BUDGET: {loaded.snapshot.apiBudget.weightedCallsThisRun} CALLS / 3H ({loaded.snapshot.apiBudget.freeDailyLimitPct}% OF FREE DAILY TIER)
              </span>
            </div>
          </section>
        </>
      )}
    </div>
  );
};
