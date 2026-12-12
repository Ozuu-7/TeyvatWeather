import React, { useState } from 'react';
import { ELEMENTS_LORE, ELEMENT_ORDER } from '../data/elementsLore';
import type { ElementId } from '../types';
import {
  AstroDial,
  ElementGlyph,
  FontaineEngravedPlate,
  FourPointStar,
  StampSeal,
} from '@/shared/components/AlmanacArt';

export const StyleTileView: React.FC = () => {
  const [previewEl, setPreviewEl] = useState<ElementId>('hydro');

  return (
    <div className="ruled-sheet" data-element={previewEl}>
      <header className="almanac-masthead">
        <div>
          <span className="mono-tag mono-tag--accent">MILESTONE 2 · SHARED DESIGN SYSTEM</span>
          <h1 className="masthead-element" style={{ marginTop: '0.4rem' }}>
            ALMANAC <span className="masthead-element__nation">/ STYLE TILE</span>
          </h1>
          <p className="mono-micro" style={{ margin: '0.45rem 0 0' }}>
            Warm dotted archival paper · Obsidian night observatory · 7 cohesive element tint systems · Reusable across future modules
          </p>
        </div>
        <StampSeal topText="DESIGN SYSTEM · TOKENS" bottomText="TEYVAT ALMANAC · V0.1" centerCode="SYS" />
      </header>

      {/* Element Swatch Selector */}
      <section className="ruled-row">
        <div className="ruled-cell">
          <div className="cell-head">
            <span className="mono-micro">01 · SEVEN ELEMENT ACCENT SYSTEMS (CLICK TO TEST LIVE TINT)</span>
            <span className="mono-micro">ACTIVE: {previewEl.toUpperCase()}</span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.55rem' }}>
            {ELEMENT_ORDER.map((id) => (
              <button
                key={id}
                type="button"
                className={`tactile-btn ${previewEl === id ? 'tactile-btn--accent' : ''}`}
                onClick={() => setPreviewEl(id)}
              >
                <ElementGlyph element={id} size={15} />
                {ELEMENTS_LORE[id].name} · {ELEMENTS_LORE[id].nation}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Typography Roles */}
      <section className="ruled-row ruled-row--3col">
        <div className="ruled-cell">
          <div className="cell-head">
            <span className="mono-micro">ROLE 1 · DISPLAY</span>
            <span className="mono-micro">SYNE + SILKSCREEN</span>
          </div>
          <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '2rem', lineHeight: 0.96 }}>
            HYDRO / FONTAINE
          </div>
          <div className="pixel-temp" style={{ fontSize: '2.1rem', marginTop: '0.5rem' }}>
            12°C
          </div>
          <p className="cell-caption" style={{ marginTop: '0.5rem' }}>
            Wide architectural display for element/nation headers; crisp pixel numerals for instrument temperature telemetry.
          </p>
        </div>

        <div className="ruled-cell ruled-cell--dotted">
          <div className="cell-head">
            <span className="mono-micro">ROLE 2 · DATA & STAMPS</span>
            <span className="mono-micro">SPACE MONO</span>
          </div>
          <p style={{ fontFamily: 'var(--font-mono)', fontSize: '0.82rem', lineHeight: 1.65, margin: 0 }}>
            60.39°N · 5.32°E · BERGEN<br />
            PRESSURE: 1009 HPA<br />
            SOLAR ELEV: +0.42 RAD<br />
            LUNAR ILLUM: 68% WAXING
          </p>
          <div style={{ marginTop: '0.75rem', display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
            <span className="mono-tag mono-tag--accent">LIVE SKY</span>
            <span className="mono-tag">FAN MAPPING</span>
          </div>
        </div>

        <div className="ruled-cell">
          <div className="cell-head">
            <span className="mono-micro">ROLE 3 · LORE & MARGINALIA</span>
            <span className="mono-micro">NEWSREADER + CAVEAT</span>
          </div>
          <p className="lore-prose" style={{ fontSize: '0.98rem', margin: '0 0 0.5rem' }}>
            Perched atop an elevated plateau fed by endless cascades, Fontaine channels every raindrop through stone aqueducts.
          </p>
          <span className="margin-note">“Check barometer before crossing the aquabus.”</span>
        </div>
      </section>

      {/* Instrument Bay & Engraving Specimen */}
      <section className="ruled-row ruled-row--split">
        <div className="ruled-cell ruled-cell--instrument">
          <div className="cell-head" style={{ borderColor: 'rgba(239,233,220,0.22)' }}>
            <span className="mono-micro">INSTRUMENT BAY SPECIMEN (NIGHT OBSERVATORY)</span>
            <FourPointStar size={14} />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', flexWrap: 'wrap' }}>
            <AstroDial
              windDeg={228}
              windKmh={24}
              solar={{
                elevation: 0.4,
                phase: 'twilight',
                daylightProgress: 0.72,
                sunriseLabel: '07:12',
                sunsetLabel: '18:38',
                localTimeLabel: '16:15',
              }}
              moon={{ phase: 0.34, illuminationPct: 71, label: 'Waxing Gibbous' }}
            />
            <p className="cell-caption" style={{ maxWidth: '30ch' }}>
              Obsidian instrument panel framed in warm bone hairlines, inspired by classic astronomical telemetry dials.
            </p>
          </div>
        </div>

        <div className="ruled-cell" style={{ padding: 0, position: 'relative', minHeight: '220px', background: 'linear-gradient(180deg, #1b5c7d 0%, #6ba5be 68%, #153447 100%)', overflow: 'hidden' }}>
          <div style={{ position: 'relative', zIndex: 4, padding: '0.8rem 1rem' }}>
            <span className="sky-lens sky-lens--compact" style={{ display: 'inline-block' }}>
              <span className="sky-lens__label">ENGRAVED LANDMARK PLATE · FONTAINE</span>
            </span>
          </div>
          <FontaineEngravedPlate pointerX={0} isNight={false} />
        </div>
      </section>
    </div>
  );
};
