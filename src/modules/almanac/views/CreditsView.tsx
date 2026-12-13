import React from 'react';
import { ELEMENTS_LORE, ELEMENT_ORDER } from '../data/elementsLore';

export const CreditsView: React.FC = () => (
  <div className="ruled-sheet">
    <header className="almanac-masthead">
      <div>
        <span className="mono-tag mono-tag--accent">ATTRIBUTION · LICENSES · SOURCES</span>
        <h1 className="masthead-element" style={{ marginTop: '0.4rem' }}>
          CREDITS <span className="masthead-element__nation">/ LEGAL</span>
        </h1>
        <p className="mono-micro" style={{ margin: '0.45rem 0 0' }}>
          Non-commercial, unofficial Genshin Impact fan project · Open-Meteo CC BY 4.0 · Original shaders & engraved plates
        </p>
      </div>
    </header>

    <section className="ruled-row ruled-row--split">
      <div className="ruled-cell">
        <div className="cell-head">
          <span className="mono-micro">WEATHER DATA · CC BY 4.0</span>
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
          <em>Genshin Impact</em>, Teyvat, the Seven Elements, nation names, characters, and canonical lore are trademarks and copyrights of <strong>HoYoverse / COGNOSPHERE PTE. LTD.</strong>
        </p>
        <p className="cell-caption">
          Official nation concept art and regional vista images © HoYoverse, referenced via Genshin Impact Wiki for non-commercial fan showcase. The meteorological Weather-to-Teyvat scoring rules in <code>MAPPING.md</code> are an original fan interpretation and not official lore.
        </p>
      </div>
    </section>

    <section className="ruled-row">
      <div className="ruled-cell">
        <div className="cell-head">
          <span className="mono-micro">VERIFIED LORE SOURCES REGISTER</span>
          <span className="mono-micro">ZERO INVENTED LORE</span>
        </div>
        <div style={{ display: 'grid', gap: '0.55rem' }}>
          {ELEMENT_ORDER.map((id) => {
            const e = ELEMENTS_LORE[id];
            return (
              <div
                key={id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: '1rem',
                  flexWrap: 'wrap',
                  paddingBottom: '0.45rem',
                  borderBottom: '1px dashed var(--rule)',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.75rem',
                }}
              >
                <strong>
                  {e.name} · {e.nation}
                </strong>
                <span>{e.sourceLabel}</span>
                <a href={e.sourceUrl} target="_blank" rel="noreferrer" style={{ color: 'var(--accent)' }}>
                  Verify ↗
                </a>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  </div>
);
