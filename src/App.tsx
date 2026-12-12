import React, { useEffect } from 'react';
import Lenis from 'lenis';
import { useAlmanacStore } from './modules/almanac/state/useAlmanacStore';
import { AlmanacView } from './modules/almanac/views/AlmanacView';
import { StyleTileView } from './modules/almanac/views/StyleTileView';
import { CreditsView } from './modules/almanac/views/CreditsView';
import { CitySearchModal } from './modules/almanac/components/CitySearchModal';
import { FourPointStar } from './shared/components/AlmanacArt';

export const App: React.FC = () => {
  const {
    route,
    setRoute,
    units,
    toggleUnits,
    setSearchOpen,
    init,
    reading,
    timeOverride,
  } = useAlmanacStore();

  useEffect(() => {
    void init();
    const onHash = () => {
      const h = window.location.hash.replace(/^#\/?/, '');
      if (h === 'style-tile' || h === 'credits') setRoute(h);
      else setRoute('almanac');
    };
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('hashchange', onHash);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('keydown', onKey);
    };
  }, [init, setRoute, setSearchOpen]);

  // Lenis smooth scroll (respects prefers-reduced-motion)
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;
    const lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
    let rafId = 0;
    const raf = (t: number) => {
      lenis.raf(t);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);
    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, []);

  // Sync live Element & Solar Time Phase to <html> data attributes
  useEffect(() => {
    const activeEl = reading?.dominant ?? 'hydro';
    const activePhase = timeOverride ?? reading?.solar.phase ?? 'day';
    document.documentElement.setAttribute('data-element', activeEl);
    document.documentElement.setAttribute('data-time-phase', activePhase);
  }, [reading, timeOverride]);

  return (
    <div className="almanac-shell">
      <div className="almanac-grain" aria-hidden="true" />

      <header className="almanac-topbar">
        <div className="almanac-topbar__inner">
          <button type="button" className="brand-mark" onClick={() => setRoute('almanac')}>
            <span className="brand-mark__star">
              <FourPointStar size={20} />
            </span>
            <span>
              <span className="brand-mark__title">Teyvat Almanac</span>
              <span className="brand-mark__sub">Field Observatory · Live Sky</span>
            </span>
          </button>

          <nav className="pill-nav" aria-label="Primary navigation">
            <button
              type="button"
              className={`pill-nav__btn ${route === 'almanac' ? 'pill-nav__btn--active' : ''}`}
              onClick={() => setRoute('almanac')}
            >
              Almanac
            </button>
            <button
              type="button"
              className={`pill-nav__btn ${route === 'style-tile' ? 'pill-nav__btn--active' : ''}`}
              onClick={() => setRoute('style-tile')}
            >
              Style Tile
            </button>
            <button
              type="button"
              className={`pill-nav__btn ${route === 'credits' ? 'pill-nav__btn--active' : ''}`}
              onClick={() => setRoute('credits')}
            >
              Credits
            </button>
          </nav>

          <div className="topbar-controls">
            <button
              type="button"
              className="tactile-btn"
              onClick={() => setSearchOpen(true)}
              aria-label="Open city search"
            >
              Search City · ⌘K
            </button>
            <button
              type="button"
              className="tactile-btn"
              onClick={toggleUnits}
              aria-label="Toggle metric or imperial units"
            >
              {units === 'metric' ? '°C · KM/H' : '°F · MPH'}
            </button>
          </div>
        </div>
      </header>

      <main className="almanac-main">
        {route === 'almanac' && <AlmanacView />}
        {route === 'style-tile' && <StyleTileView />}
        {route === 'credits' && <CreditsView />}

        <footer className="almanac-footer">
          <div>
            <strong>TEYVAT ALMANAC</strong> — Unofficial, non-commercial fan project. Genshin Impact © HoYoverse.
            Weather-to-element mapping is a fan-made interpretation, not official lore.
          </div>
          <div>
            <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
              Weather data by Open-Meteo.com
            </a>{' '}
            (CC BY 4.0) · Forecasts are not guarantees or emergency safety alerts.
          </div>
        </footer>
      </main>

      <CitySearchModal />
    </div>
  );
};
