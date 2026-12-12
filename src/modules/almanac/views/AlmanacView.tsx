import React, { useMemo, useState } from 'react';
import { useAlmanacStore } from '../state/useAlmanacStore';
import { ELEMENTS_LORE, ELEMENT_ORDER } from '../data/elementsLore';
import { compassDirection, describeWmoCode } from '../engine/weatherMapper';
import { SkyWindowCanvas } from '@/shared/scene/SkyWindowCanvas';
import {
  ArrowNE,
  AstroDial,
  ElementGlyph,
  FourPointStar,
  OrbitalReticleOverlay,
} from '@/shared/components/AlmanacArt';
import { useClipReveal } from '@/shared/motion/useClipReveal';
import type { TimePhase } from '../types';

function formatTemp(c: number, units: 'metric' | 'imperial'): string {
  if (units === 'imperial') return `${Math.round((c * 9) / 5 + 32)}°F`;
  return `${Math.round(c)}°C`;
}

function formatWind(kmh: number, units: 'metric' | 'imperial'): { val: string; unit: string } {
  if (units === 'imperial') return { val: `${Math.round(kmh * 0.621371)}`, unit: 'MPH' };
  return { val: `${Math.round(kmh)}`, unit: 'KM/H' };
}

function formatVis(m: number, units: 'metric' | 'imperial'): string {
  if (units === 'imperial') return `${(m / 1609.34).toFixed(1)} mi`;
  return `${(m / 1000).toFixed(1)} km`;
}

export const AlmanacView: React.FC = () => {
  const {
    weather,
    reading,
    loading,
    errorBanner,
    location,
    units,
    favorites,
    toggleFavorite,
    setSearchOpen,
    useMyLocation,
    geoStatus,
    timeOverride,
    setTimeOverride,
    selectLocation,
  } = useAlmanacStore();

  const [activeTab, setActiveTab] = useState<'scoring' | 'outlook'>('scoring');
  const [pointer, setPointer] = useState({ x: 0, y: 0 });
  const sheetRef = useClipReveal<HTMLDivElement>([location.id]);

  const activeElement = reading?.dominant ?? 'hydro';
  const elemMeta = ELEMENTS_LORE[activeElement];

  const effectiveTimePhase: TimePhase = timeOverride ?? reading?.solar.phase ?? 'day';
  const effectiveSolarElev = useMemo(() => {
    if (timeOverride === 'day') return 0.68;
    if (timeOverride === 'twilight') return 0.02;
    if (timeOverride === 'night') return -0.62;
    return reading?.solar.elevation ?? 0.45;
  }, [timeOverride, reading]);

  const isSaved = favorites.some(
    (f) => f.id === location.id || (f.name === location.name && f.country === location.country)
  );

  // Derive normalized live meteorological uniforms for the Three.js GLSL shader
  const sceneUniforms = useMemo(() => {
    const c = weather?.current;
    if (!c) {
      return {
        cloudCover: 0.72,
        rainIntensity: 0.55,
        snowIntensity: 0,
        windSlant: 0.35,
        windSpeedFactor: 1.0,
        fogDensity: 0.35,
      };
    }
    const rawRain = c.rainMm + c.showersMm + (c.temperatureC > 1 ? c.precipitationMm : 0);
    const isRainWmo =
      (c.weatherCode >= 51 && c.weatherCode <= 55) ||
      (c.weatherCode >= 61 && c.weatherCode <= 65) ||
      (c.weatherCode >= 80 && c.weatherCode <= 82);
    const rainIntensity = Math.min(1, rawRain / 6 + (isRainWmo ? 0.42 : 0));

    const snowIntensity = Math.min(
      1,
      c.snowfallCm / 2 + (c.weatherCode >= 71 && c.weatherCode <= 77 ? 0.55 : 0)
    );

    const windRad = ((c.windDirectionDeg - 180) * Math.PI) / 180;
    const windSlant = Math.sin(windRad) * Math.min(1, c.windSpeedKmh / 35);
    const windSpeedFactor = Math.max(0.45, Math.min(2.2, 0.5 + c.windSpeedKmh / 24));
    const fogDensity = Math.max(0, Math.min(1, 1 - c.visibilityM / 14000));

    return {
      cloudCover: c.cloudCoverPct / 100,
      rainIntensity,
      snowIntensity,
      windSlant,
      windSpeedFactor,
      fogDensity,
    };
  }, [weather]);

  const maxScore = useMemo(() => {
    if (!reading) return 100;
    return Math.max(60, ...Object.values(reading.scores));
  }, [reading]);

  const windFmt = weather ? formatWind(weather.current.windSpeedKmh, units) : { val: '--', unit: 'KM/H' };

  return (
    <div ref={sheetRef} className="ruled-sheet">
      {/* ── Status / Error / Geolocation Prompt Strip ── */}
      {errorBanner && (
        <div
          role="status"
          className="label-bar"
          style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
        >
          <span>ALMANAC NOTICE · {errorBanner}</span>
          <button
            type="button"
            onClick={() => selectLocation(location, true)}
            style={{
              background: 'none',
              border: '1px solid currentColor',
              borderRadius: '999px',
              padding: '0.12rem 0.55rem',
              cursor: 'pointer',
              fontSize: '0.64rem',
            }}
          >
            RETRY LIVE
          </button>
        </div>
      )}

      {/* ── Masthead Strip: Element + Nation Display Type & Pixel Temperature ── */}
      <header className="almanac-masthead">
        <div>
          <div className="masthead-kicker">
            <span className="mono-tag mono-tag--accent">
              <ElementGlyph element={activeElement} size={14} />
              {`LIVE SKY · ${elemMeta.name.toUpperCase()}`}
            </span>
            {reading?.reaction && (
              <span className="mono-tag">
                REACTION: {reading.reaction.name}
              </span>
            )}
            <span className="mono-micro">
              SOLAR PHASE: {effectiveTimePhase.toUpperCase()}
              {timeOverride ? ' (MANUAL)' : ' (REAL TIME)'}
            </span>
          </div>

          <h1 className="masthead-element">
            {elemMeta.name} <span className="masthead-element__nation">/ {elemMeta.nation}</span>
          </h1>
          <p className="mono-micro" style={{ margin: '0.4rem 0 0' }}>
            {elemMeta.epithet} · {reading ? reading.wmoLabel : 'Reading sky…'}
          </p>
        </div>

        <div className="masthead-temp-cluster">
          <div>
            <p className="masthead-city">
              {location.name}
              {location.country ? `, ${location.country}` : ''}
            </p>
            <span className="mono-micro">
              LOCAL {reading?.solar.localTimeLabel ?? '--:--'} · {weather?.timezone ?? 'AUTO'}
            </span>
            <div style={{ display: 'flex', gap: '0.4rem', justifyContent: 'flex-end', marginTop: '0.45rem', flexWrap: 'wrap' }}>
              <button type="button" className="tactile-btn" onClick={() => setSearchOpen(true)}>
                Change City <ArrowNE size={11} />
              </button>
              <button
                type="button"
                className="tactile-btn"
                onClick={useMyLocation}
                disabled={geoStatus === 'requesting'}
              >
                {geoStatus === 'requesting' ? 'Locating…' : 'My Location'}
              </button>
              <button
                type="button"
                className="tactile-btn"
                onClick={() => toggleFavorite(location)}
                aria-label={isSaved ? 'Remove city from saved favorites' : 'Save city to favorites'}
                title={isSaved ? 'Saved observatory' : 'Save observatory'}
              >
                {isSaved ? '★ Saved' : '☆ Save'}
              </button>
            </div>
          </div>
          <div className="pixel-temp" aria-live="polite">
            {weather ? formatTemp(weather.current.temperatureC, units) : '--°'}
          </div>
        </div>
      </header>

      {/* ── HERO ROW: Living Shader Sky Window + Precision Telemetry Column ── */}
      <section className="ruled-row ruled-row--hero" aria-label="Live Teyvat Sky Observatory">
        {/* Left: Living WebGL Sky Window + Engraved Fontaine Horizon */}
        <div
          className="ruled-cell"
          style={{ padding: 0 }}
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
            const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
            setPointer({ x: nx, y: ny });
          }}
          onMouseLeave={() => setPointer({ x: 0, y: 0 })}
        >
          <div className="sky-stage">
            {/* Layer 1: High-Resolution Official Nation Vista with Real Solar Color Grading & Parallax */}
            <div className="sky-stage__photo-wrap" aria-hidden="true">
              <img
                key={elemMeta.id}
                src={elemMeta.sceneImageUrl}
                alt=""
                referrerPolicy="no-referrer"
                className={`sky-stage__photo sky-stage__photo--${effectiveTimePhase}`}
                style={{
                  transform: `translate3d(${(pointer.x * -10).toFixed(1)}px, ${(pointer.y * -6).toFixed(1)}px, 0) scale(1.06)`,
                }}
              />
              <div className={`sky-stage__grade sky-stage__grade--${effectiveTimePhase}`} />
            </div>

            {/* Layer 2: Transparent Three.js GLSL Live Weather Overlay (Rain, Snow, Mist, Moon, Elemental Motes) */}
            <SkyWindowCanvas
              element={activeElement}
              solarElevation={effectiveSolarElev}
              cloudCover={sceneUniforms.cloudCover}
              rainIntensity={sceneUniforms.rainIntensity}
              snowIntensity={sceneUniforms.snowIntensity}
              windSlant={sceneUniforms.windSlant}
              windSpeedFactor={sceneUniforms.windSpeedFactor}
              fogDensity={sceneUniforms.fogDensity}
              moonPhase={reading?.moon.phase ?? 0.35}
              pointerX={pointer.x}
              pointerY={pointer.y}
            />

            {/* Layer 3: Subtle Orbital Drafting Reticle */}
            <OrbitalReticleOverlay lat={location.latitude} lon={location.longitude} />

            {/* Accessible screen-reader plain-language sky description */}
            <p className="sr-only" aria-live="polite">
              {reading?.plainSummary ?? 'Loading live sky weather summary.'}
            </p>

            {/* Top Glass HUD Lens (restrained Studio Regine glass) */}
            <div className="sky-stage__hud-top">
              <div className="sky-lens">
                <span className="sky-lens__label">
                  {loading ? 'OBSERVING SKY…' : weather?.fromCache ? 'CACHED READING (12M)' : 'LIVE OPEN-METEO'}
                </span>
                <span className="sky-lens__value">
                  {reading ? reading.wmoLabel : 'Connecting…'}
                  {weather && weather.current.precipitationMm > 0
                    ? ` · ${weather.current.precipitationMm.toFixed(1)} mm`
                    : ''}
                </span>
              </div>
            </div>

            {/* Bottom Glass HUD + Real Solar Phase Inspector */}
            <div className="sky-stage__hud-bottom">
              <div className="sky-lens">
                <span className="sky-lens__label">
                  {reading?.reaction
                    ? `ELEMENTAL REACTION · ${reading.reaction.pair.join(' + ').toUpperCase()}`
                    : `${elemMeta.name.toUpperCase()} · ${elemMeta.nation.toUpperCase()}`}
                </span>
                <span className="sky-lens__value">
                  {reading?.reaction
                    ? `${reading.reaction.name} — ${reading.reaction.weatherReason}`
                    : elemMeta.sceneLandmark}
                </span>
              </div>

              {/* Solar Lighting Test Pill (Auto real solar time vs Day/Twilight/Night preview) */}
              <div
                className="sky-lens sky-lens--compact"
                role="group"
                aria-label="Solar lighting mode"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
              >
                <span className="sky-lens__label" style={{ marginRight: '0.2rem' }}>LIGHT</span>
                {([null, 'day', 'twilight', 'night'] as Array<TimePhase | null>).map((ph) => {
                  const active = timeOverride === ph;
                  return (
                    <button
                      key={ph ?? 'auto'}
                      type="button"
                      onClick={() => setTimeOverride(ph)}
                      style={{
                        border: '1px solid currentColor',
                        borderRadius: '999px',
                        padding: '0.16rem 0.48rem',
                        fontSize: '0.62rem',
                        fontFamily: 'var(--font-mono)',
                        textTransform: 'uppercase',
                        cursor: 'pointer',
                        background: active ? 'var(--accent)' : 'transparent',
                        color: active ? 'var(--accent-ink)' : 'inherit',
                        fontWeight: active ? 700 : 400,
                      }}
                    >
                      {ph ?? 'Real'}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Obsidian Astrolabe & Scoring Instrument Column (Uploaded Image 3 inspiration) */}
        <aside className="ruled-cell" style={{ padding: 0 }} aria-label="Atmospheric Telemetry Instruments">
          <div className="instrument-stack">
            {/* Top Obsidian Dial Instrument */}
            <div className="instrument-block ruled-cell--instrument">
              <div className="cell-head" style={{ borderColor: 'rgba(239,233,220,0.22)' }}>
                <span className="mono-micro">ASTRO-WIND COMPASS</span>
                <span className="mono-micro">
                  {weather ? `${compassDirection(weather.current.windDirectionDeg)} · ${Math.round(weather.current.windDirectionDeg)}°` : '--'}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
                <AstroDial
                  windDeg={weather?.current.windDirectionDeg ?? 220}
                  windKmh={weather?.current.windSpeedKmh ?? 0}
                  solar={
                    reading?.solar ?? {
                      elevation: 0.5,
                      phase: 'day',
                      daylightProgress: 0.5,
                      sunriseLabel: '06:30',
                      sunsetLabel: '18:30',
                      localTimeLabel: '12:00',
                    }
                  }
                  moon={reading?.moon ?? { phase: 0.35, illuminationPct: 68, label: 'Waxing Gibbous' }}
                />
                <div style={{ flex: 1, minWidth: '130px', display: 'grid', gap: '0.55rem' }}>
                  <div>
                    <span className="mono-micro">SUNRISE / SUNSET</span>
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.86rem', fontWeight: 700 }}>
                      {reading?.solar.sunriseLabel ?? '--:--'} → {reading?.solar.sunsetLabel ?? '--:--'}
                    </div>
                  </div>
                  <div>
                    <span className="mono-micro">LUNAR PHASE</span>
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.82rem' }}>
                      {reading?.moon.label ?? '--'} ({reading?.moon.illuminationPct ?? 0}%)
                    </div>
                  </div>
                  <div>
                    <span className="mono-micro">PRESSURE</span>
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.82rem' }}>
                      {weather ? `${Math.round(weather.current.surfacePressureHpa)} hPa` : '--'}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Paper Scoring Matrix (Transparent Fan Mapping Engine) */}
            <div className="instrument-block ruled-cell--dotted">
              <div className="cell-head">
                <span className="mono-micro">WEATHER → ELEMENT SCORE</span>
                <span className="mono-micro">FAN MAPPING</span>
              </div>
              <p className="cell-caption" style={{ fontSize: '0.84rem' }}>
                {reading?.rationale ?? 'Computing deterministic element weights…'}
              </p>
              <div className="score-bars" aria-label="Deterministic seven-element weather scores">
                {ELEMENT_ORDER.map((id) => {
                  const sc = reading?.scores[id] ?? 0;
                  const pct = Math.max(3, Math.round((sc / maxScore) * 100));
                  const dom = id === reading?.dominant;
                  return (
                    <div
                      key={id}
                      className={`score-bar-row ${dom ? 'score-bar-row--dominant' : ''}`}
                    >
                      <span style={{ textTransform: 'uppercase' }}>{id}</span>
                      <div className="score-bar-track">
                        <div className="score-bar-fill" style={{ width: `${pct}%` }} />
                      </div>
                      <span style={{ textAlign: 'right' }}>{sc}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </aside>
      </section>

      {/* ── Repeated Wide Display Section Divider (Insider Agency Reference 1) ── */}
      <div className="band-divider" aria-hidden="true">
        <div className="band-divider__track">
          <span className="band-divider__outline">{elemMeta.name}</span>
          <FourPointStar size={14} />
          <span className="band-divider__solid">{elemMeta.nation}</span>
          <FourPointStar size={14} />
          <span className="band-divider__outline">ALMANAC TELEMETRY</span>
          <FourPointStar size={14} />
          <span className="band-divider__solid">{elemMeta.name}</span>
          <FourPointStar size={14} />
          <span className="band-divider__outline">{elemMeta.nation}</span>
        </div>
      </div>

      {/* ── 4-Column Ruled Telemetry Grid (Styled as Printed Almanac Entries) ── */}
      <section className="ruled-row ruled-row--telemetry" aria-label="Detailed Meteorological Readings">
        <article className="ruled-cell clip-reveal">
          <div className="cell-head">
            <span className="mono-micro">01 · THERMAL READING</span>
            <span className="mono-micro">2M AIR</span>
          </div>
          <div className="metric-big">
            {weather ? formatTemp(weather.current.temperatureC, units) : '--'}
          </div>
          <p className="cell-caption">
            Apparent: <strong>{weather ? formatTemp(weather.current.apparentTempC, units) : '--'}</strong> · Daily range{' '}
            {weather?.daily[0]
              ? `${formatTemp(weather.daily[0].tempMinC, units)} / ${formatTemp(weather.daily[0].tempMaxC, units)}`
              : '--'}
          </p>
        </article>

        <article className="ruled-cell ruled-cell--dotted clip-reveal clip-reveal--d1">
          <div className="cell-head">
            <span className="mono-micro">02 · MOISTURE & RAIN</span>
            <span className="mono-micro">{weather?.current.precipProbPct ?? 0}% PROB</span>
          </div>
          <div className="metric-big">
            {weather ? `${weather.current.humidityPct}%` : '--'}
            <span className="metric-unit">RH</span>
          </div>
          <p className="cell-caption">
            Precipitation: <strong>{weather ? `${weather.current.precipitationMm.toFixed(1)} mm` : '--'}</strong> · Cloud deck{' '}
            <strong>{weather ? `${weather.current.cloudCoverPct}%` : '--'}</strong>
          </p>
          {/* 5-pillar moisture & cloud gauge inspired by Uploaded Image 3 */}
          <div className="pillar-meter" aria-hidden="true">
            {[
              weather?.current.humidityPct ?? 50,
              weather?.current.cloudCoverPct ?? 50,
              weather?.current.precipProbPct ?? 40,
              Math.min(100, (weather?.current.precipitationMm ?? 0) * 18 + 12),
              Math.min(100, (weather?.current.uvIndex ?? 1) * 10 + 10),
            ].map((val, i) => (
              <div key={i} className="pillar-meter__col">
                <div className="pillar-meter__fill" style={{ height: `${Math.max(10, val)}%` }} />
              </div>
            ))}
          </div>
        </article>

        <article className="ruled-cell clip-reveal clip-reveal--d2">
          <div className="cell-head">
            <span className="mono-micro">03 · WIND & GUSTS</span>
            <span className="mono-micro">{weather ? compassDirection(weather.current.windDirectionDeg) : '--'}</span>
          </div>
          <div className="metric-big">
            {windFmt.val}
            <span className="metric-unit">{windFmt.unit}</span>
          </div>
          <p className="cell-caption">
            Gusts up to{' '}
            <strong>
              {weather
                ? `${formatWind(weather.current.windGustsKmh, units).val} ${windFmt.unit}`
                : '--'}
            </strong>{' '}
            · Bearing {weather ? `${Math.round(weather.current.windDirectionDeg)}°` : '--'}
          </p>
        </article>

        <article className="ruled-cell ruled-cell--dotted clip-reveal clip-reveal--d3">
          <div className="cell-head">
            <span className="mono-micro">04 · CLARITY & UV</span>
            <span className="mono-micro">OPTICAL</span>
          </div>
          <div className="metric-big">
            {weather ? formatVis(weather.current.visibilityM, units) : '--'}
          </div>
          <p className="cell-caption">
            UV Index: <strong>{weather ? weather.current.uvIndex.toFixed(1) : '--'}</strong> · Barometer{' '}
            <strong>{weather ? `${Math.round(weather.current.surfacePressureHpa)} hPa` : '--'}</strong>
          </p>
        </article>
      </section>

      {/* ── Folder-Tab Almanac Section (Bloom Reference 2) ── */}
      <nav className="folder-tabs" aria-label="Almanac folio tabs">
        <button
          type="button"
          className={`folder-tab ${activeTab === 'scoring' ? 'folder-tab--active' : ''}`}
          onClick={() => setActiveTab('scoring')}
        >
          I. Plain-Language Sky Log
        </button>
        <button
          type="button"
          className={`folder-tab ${activeTab === 'outlook' ? 'folder-tab--active' : ''}`}
          onClick={() => setActiveTab('outlook')}
        >
          II. 7-Day Preview (Live Data)
        </button>
      </nav>

      {/* ── Tab Content Area ── */}
      {activeTab === 'scoring' && (
        <section className="ruled-row">
          <div className="ruled-cell">
            <div className="cell-head">
              <span className="mono-micro">ACCESSIBLE SKY TRANSCRIPTION</span>
              <span className="mono-micro">WMO CODE {weather?.current.weatherCode ?? '--'}</span>
            </div>
            <p className="lore-prose">{reading?.plainSummary ?? 'Loading sky report…'}</p>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', paddingTop: '0.75rem', borderTop: '1px dashed var(--rule)' }}>
              <p className="cell-caption">
                Deterministic rationale: <strong>{reading?.rationale}</strong>
              </p>
              <span className="mono-micro">
                Weather data by{' '}
                <a href="https://open-meteo.com/" target="_blank" rel="noreferrer" style={{ color: 'var(--accent)' }}>
                  Open-Meteo.com
                </a>{' '}
                (CC BY 4.0)
              </span>
            </div>
          </div>
        </section>
      )}

      {activeTab === 'outlook' && (
        <section className="ruled-row">
          <div className="ruled-cell" style={{ overflowX: 'auto' }}>
            <div className="cell-head">
              <span className="mono-micro">7-DAY LIVE OPEN-METEO TABLE</span>
              <span className="mono-micro">CYLINDER CAROUSEL ARRIVES IN MILESTONE 4</span>
            </div>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: 'var(--font-mono)', fontSize: '0.76rem' }}>
              <thead>
                <tr style={{ borderBottom: '1.5px solid var(--rule-strong)', textAlign: 'left' }}>
                  <th style={{ padding: '0.45rem' }}>DATE</th>
                  <th style={{ padding: '0.45rem' }}>SKY CONDITION</th>
                  <th style={{ padding: '0.45rem' }}>MIN / MAX</th>
                  <th style={{ padding: '0.45rem' }}>RAIN / SNOW</th>
                  <th style={{ padding: '0.45rem' }}>MAX WIND</th>
                  <th style={{ padding: '0.45rem' }}>SUNRISE → SUNSET</th>
                </tr>
              </thead>
              <tbody>
                {(weather?.daily ?? []).map((day) => (
                  <tr key={day.date} style={{ borderBottom: '1px solid var(--rule)' }}>
                    <td style={{ padding: '0.48rem', fontWeight: 700 }}>{day.date}</td>
                    <td style={{ padding: '0.48rem' }}>{describeWmoCode(day.weatherCode)}</td>
                    <td style={{ padding: '0.48rem' }}>
                      {formatTemp(day.tempMinC, units)} / {formatTemp(day.tempMaxC, units)}
                    </td>
                    <td style={{ padding: '0.48rem' }}>
                      {day.rainSumMm.toFixed(1)} mm · {day.snowfallSumCm.toFixed(1)} cm
                    </td>
                    <td style={{ padding: '0.48rem' }}>
                      {formatWind(day.windSpeedMaxKmh, units).val} {windFmt.unit}
                    </td>
                    <td style={{ padding: '0.48rem' }}>
                      {day.sunrise.slice(11, 16)} → {day.sunset.slice(11, 16)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
