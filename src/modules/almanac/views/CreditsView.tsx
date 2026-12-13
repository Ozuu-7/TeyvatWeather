import React from 'react';
import { ArrowNE } from '@/shared/components/AlmanacArt';

const REPO_URL = 'https://github.com/Ozuu-7/TeyvatWeather';

export const CreditsView: React.FC = () => (
  <div className="ruled-sheet">
    <header className="almanac-masthead">
      <div>
        <span className="mono-tag mono-tag--accent">ATTRIBUTION · LICENSES · OPEN SOURCE</span>
        <h1 className="masthead-element" style={{ marginTop: '0.4rem' }}>
          CREDITS <span className="masthead-element__nation">/ LEGAL</span>
        </h1>
        <p className="mono-micro" style={{ margin: '0.45rem 0 0' }}>
          Non-commercial, unofficial Genshin Impact fan project · Open-Meteo CC BY 4.0 · GeoNames CC BY 4.0
        </p>
      </div>
    </header>

    <section className="ruled-row ruled-row--split">
      <div className="ruled-cell">
        <div className="cell-head">
          <span className="mono-micro">WEATHER & GEOGRAPHIC DATA · CC BY 4.0</span>
        </div>
        <p className="lore-prose">
          All live weather and geocoding data are provided by{' '}
          <a href="https://open-meteo.com/" target="_blank" rel="noreferrer" style={{ color: 'var(--accent)' }}>
            Open-Meteo.com
          </a>{' '}
          under the Creative Commons Attribution 4.0 International (CC BY 4.0) license, drawing from national weather services including NOAA, DWD, ECMWF, and Météo-France. Wayfinder reads a static pre-built snapshot updated on a schedule with zero live API calls from visitors.
        </p>
        <p className="lore-prose" style={{ fontSize: '0.96rem' }}>
          Curated global city coordinates, populations, and timezones are sourced from{' '}
          <a href="https://www.geonames.org/" target="_blank" rel="noreferrer" style={{ color: 'var(--accent)' }}>
            GeoNames.org
          </a>{' '}
          under the Creative Commons Attribution 4.0 International (CC BY 4.0) license.
        </p>
        <p className="cell-caption">
          <strong>Safety Notice:</strong> Weather readings and elemental interpretations on this site are for creative exploration only and are <strong>not</strong> official forecasts or emergency safety alerts.
        </p>
      </div>

      <div className="ruled-cell ruled-cell--dotted">
        <div className="cell-head">
          <span className="mono-micro">HOYOVERSE IP & FAN MAPPING</span>
        </div>
        <p className="lore-prose">
          <em>Genshin Impact</em>, Teyvat, the Seven Elements, nation names, characters, and official artwork are trademarks and copyrights of <strong>HoYoverse / COGNOSPHERE PTE. LTD.</strong>
        </p>
        <p className="cell-caption">
          Official nation concept art and regional vista images © HoYoverse, referenced via Genshin Impact Wiki for non-commercial fan showcase. The meteorological Weather-to-Teyvat scoring rules in <code>MAPPING.md</code> are an original fan interpretation and not official lore.
        </p>
      </div>
    </section>

    {/* Subtle, Almanac-Styled GitHub Repository Card */}
    <section className="ruled-row">
      <div
        className="ruled-cell ruled-cell--dotted"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1.5rem',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ maxWidth: '60ch' }}>
          <div className="cell-head" style={{ marginBottom: '0.65rem' }}>
            <span className="mono-micro">OPEN SOURCE · FIELD NOTEBOOK</span>
            <span className="mono-micro">MIT LICENSE · ZERO ADS</span>
          </div>
          <h2
            style={{
              fontFamily: 'var(--font-display)',
              fontWeight: 800,
              fontSize: 'clamp(1.25rem, 2.4vw, 1.7rem)',
              margin: '0 0 0.4rem',
              letterSpacing: '0.02em',
            }}
          >
            Ozuu-7 / <span style={{ color: 'var(--accent)' }}>TeyvatWeather</span>
          </h2>
          <p className="lore-prose" style={{ margin: 0, fontSize: '0.98rem' }}>
            Curious how your local forecast becomes a Teyvat element, or want to suggest a city for Wayfinder? The full source code, weather scoring rules, and 3-hour snapshot workflow are open to browse on GitHub — feel free to take a look or leave a star if you enjoyed exploring the sky.
          </p>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.55rem' }}>
          <a
            href={REPO_URL}
            target="_blank"
            rel="noreferrer"
            className="tactile-btn tactile-btn--accent"
            style={{ textDecoration: 'none', padding: '0.62rem 1.15rem' }}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M12 1.5C6.2 1.5 1.5 6.2 1.5 12c0 4.64 3.01 8.57 7.18 9.96.52.1.72-.23.72-.5 0-.25-.01-1.08-.01-1.95-2.92.63-3.54-1.24-3.54-1.24-.48-1.21-1.17-1.54-1.17-1.54-.95-.65.07-.64.07-.64 1.06.07 1.61 1.08 1.61 1.08.94 1.61 2.46 1.14 3.06.87.09-.68.37-1.14.67-1.41-2.33-.26-4.78-1.17-4.78-5.19 0-1.15.41-2.08 1.08-2.82-.11-.26-.47-1.33.1-2.78 0 0 .88-.28 2.89 1.08a10.02 10.02 0 0 1 5.26 0c2-1.36 2.88-1.08 2.88-1.08.58 1.45.22 2.52.11 2.78.67.74 1.08 1.67 1.08 2.82 0 4.03-2.46 4.92-4.8 5.18.38.33.71.97.71 1.95 0 1.41-.01 2.55-.01 2.9 0 .28.19.61.72.5A10.51 10.51 0 0 0 22.5 12C22.5 6.2 17.8 1.5 12 1.5Z" />
            </svg>
            View Repository on GitHub <ArrowNE size={12} />
          </a>
          <a
            href={`${REPO_URL}/blob/main/MAPPING.md`}
            target="_blank"
            rel="noreferrer"
            className="mono-micro"
            style={{ color: 'var(--accent)', textDecoration: 'underline', textUnderlineOffset: '3px' }}
          >
            Read weather scoring rules (MAPPING.md) ↗
          </a>
        </div>
      </div>
    </section>
  </div>
);
