import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ELEMENTS_LORE } from '@/modules/almanac/data/elementsLore';
import { useAlmanacStore } from '@/modules/almanac/state/useAlmanacStore';
import { CITY_BY_ID, CURATED_CITIES, type CuratedCity } from '@/shared/data/cities';
import { SkyWindowCanvas } from '@/shared/scene/SkyWindowCanvas';
import { ArrowNE, ElementGlyph, FourPointStar } from '@/shared/components/AlmanacArt';
import {
  GUESS_ELEMENTS,
  MAX_GUESSES,
  buildHintLadder,
  buildMysterySceneDescription,
  buildShareText,
  formatCountdownToUtcMidnight,
  formatDistance,
  formatTemp,
  formatWind,
  proximityLabel,
} from './skyguessrEngine';
import { useSkyguessrStore } from './useSkyguessrStore';
import { formatSnapshotAge } from '@/modules/wayfinder/snapshotService';

function normalizeSearch(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function filterCities(query: string, excludedIds: Set<string>): CuratedCity[] {
  const q = normalizeSearch(query);
  const available = CURATED_CITIES.filter((c) => !excludedIds.has(c.id));
  if (!q) return available.slice(0, 8);

  const starts: CuratedCity[] = [];
  const contains: CuratedCity[] = [];

  for (const c of available) {
    const nameL = normalizeSearch(c.name);
    const countryL = normalizeSearch(c.country);
    const combined = `${nameL}, ${countryL} ${normalizeSearch(c.continent)}`;
    if (nameL.startsWith(q)) starts.push(c);
    else if (combined.includes(q)) contains.push(c);
  }
  return [...starts, ...contains].slice(0, 8);
}

export const SkyguessrView: React.FC = () => {
  const { units, fastTravelToCity } = useAlmanacStore();
  const {
    initialized,
    loading,
    error,
    bank,
    snapshotPool,
    snapshotGeneratedAt,
    mode,
    endlessSource,
    dailyDateKey,
    dailyPuzzleNumber,
    dailyPuzzle,
    dailyGuesses,
    dailyStatus,
    endlessRoundCount,
    endlessPuzzle,
    endlessGuesses,
    endlessStatus,
    stats,
    tutorialOpen,
    init,
    setMode,
    setEndlessSource,
    startNewEndlessRound,
    submitGuess,
    setTutorialOpen,
    dismissTutorial,
  } = useSkyguessrStore();

  const [query, setQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);
  const [countdown, setCountdown] = useState(() => formatCountdownToUtcMidnight());
  const [pointer, setPointer] = useState({ x: 0, y: 0 });
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    void init();
  }, [init]);

  // Live 1s countdown to 00:00 UTC rollover
  useEffect(() => {
    const timer = window.setInterval(() => {
      setCountdown(formatCountdownToUtcMidnight());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Keyboard Escape for modals
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (tutorialOpen) dismissTutorial();
        else if (statsOpen) setStatsOpen(false);
        else if (dropdownOpen) setDropdownOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tutorialOpen, statsOpen, dropdownOpen, dismissTutorial]);

  const activePuzzle = mode === 'daily' ? dailyPuzzle : endlessPuzzle;
  const activeGuesses = mode === 'daily' ? dailyGuesses : endlessGuesses;
  const activeStatus = mode === 'daily' ? dailyStatus : endlessStatus;
  const targetCity = activePuzzle ? CITY_BY_ID[activePuzzle.cityId] : null;

  // Tint the page gently with the mystery sky's dominant element
  useEffect(() => {
    if (activePuzzle) {
      document.documentElement.setAttribute('data-element', activePuzzle.element);
    }
  }, [activePuzzle]);

  // Reset input & copy state on mode or round switch
  useEffect(() => {
    setQuery('');
    setDropdownOpen(false);
    setActiveIdx(0);
    setFeedback(null);
    setCopied(false);
  }, [mode, endlessRoundCount, activePuzzle?.cityId]);

  const guessedIds = useMemo(
    () => new Set(activeGuesses.map((g) => g.cityId)),
    [activeGuesses]
  );

  const suggestions = useMemo(
    () => filterCities(query, guessedIds),
    [query, guessedIds]
  );

  const hints = useMemo(() => {
    if (!activePuzzle || !targetCity) return [];
    return buildHintLadder(activePuzzle, targetCity, units);
  }, [activePuzzle, targetCity, units]);

  // Derive WebGL shader uniforms from the mystery puzzle's historical/snapshot weather
  const sceneUniforms = useMemo(() => {
    if (!activePuzzle) {
      return {
        solarElevation: 0.55,
        cloudCover: 0.4,
        rainIntensity: 0,
        snowIntensity: 0,
        windSlant: 0.15,
        windSpeedFactor: 0.8,
        fogDensity: 0.1,
      };
    }
    const isRainWmo =
      (activePuzzle.wmo >= 51 && activePuzzle.wmo <= 55) ||
      (activePuzzle.wmo >= 61 && activePuzzle.wmo <= 65) ||
      (activePuzzle.wmo >= 80 && activePuzzle.wmo <= 82) ||
      activePuzzle.wmo >= 95;
    const isSnowWmo =
      (activePuzzle.wmo >= 71 && activePuzzle.wmo <= 77) ||
      activePuzzle.wmo === 85 ||
      activePuzzle.wmo === 86;

    const rainIntensity = Math.min(
      1,
      (activePuzzle.snowCm > 0 ? 0 : activePuzzle.precipMm / 6) + (isRainWmo ? 0.42 : 0)
    );
    const snowIntensity = Math.min(
      1,
      activePuzzle.snowCm / 2 + (isSnowWmo ? 0.55 : 0)
    );
    const windSpeedFactor = Math.max(0.45, Math.min(2.2, 0.5 + activePuzzle.windKmh / 24));
    const windSlant = Math.min(0.85, activePuzzle.windKmh / 42) * 0.65;
    const fogDensity =
      activePuzzle.wmo === 45 || activePuzzle.wmo === 48
        ? 0.72
        : activePuzzle.precipMm > 2
        ? 0.35
        : 0.08;

    return {
      solarElevation: activePuzzle.isDay ? 0.62 : -0.58,
      cloudCover: activePuzzle.clouds / 100,
      rainIntensity,
      snowIntensity,
      windSlant,
      windSpeedFactor,
      fogDensity,
    };
  }, [activePuzzle]);

  const handleSelectCity = (city: CuratedCity) => {
    const res = submitGuess(city.id);
    if (!res.ok) {
      setFeedback(res.reason ?? 'Could not record guess.');
      return;
    }
    setQuery('');
    setDropdownOpen(false);
    setActiveIdx(0);
    setFeedback(null);
    inputRef.current?.focus();
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!suggestions.length) {
      setFeedback('No matching city found in the 180-city Skyguessr directory.');
      return;
    }
    const exactMatch = suggestions.find(
      (c) => normalizeSearch(c.name) === normalizeSearch(query)
    );
    handleSelectCity(exactMatch ?? suggestions[Math.min(activeIdx, suggestions.length - 1)]);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!dropdownOpen && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setDropdownOpen(true);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => (suggestions.length ? (i + 1) % suggestions.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) =>
        suggestions.length ? (i - 1 + suggestions.length) % suggestions.length : 0
      );
    } else if (e.key === 'Escape') {
      setDropdownOpen(false);
    }
  };

  const handleCopyShare = async () => {
    if (!activePuzzle) return;
    const text = buildShareText({
      mode,
      puzzleNumber: mode === 'daily' ? dailyPuzzleNumber : endlessRoundCount,
      dateKey: dailyDateKey,
      element: activePuzzle.element,
      guesses: activeGuesses,
      won: activeStatus === 'won',
      units,
    });
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      // Fallback copy via textarea
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    }
  };

  const handleFastTravelAnswer = () => {
    if (!targetCity || !activePuzzle) return;
    const meta = ELEMENTS_LORE[activePuzzle.element];
    void fastTravelToCity(
      {
        id: targetCity.id,
        name: targetCity.name,
        country: targetCity.country,
        countryCode: targetCity.countryCode,
        latitude: targetCity.lat,
        longitude: targetCity.lon,
        timezone: targetCity.timezone,
      },
      `${meta.name} / ${meta.nation}`
    );
  };

  const elemMeta = activePuzzle ? ELEMENTS_LORE[activePuzzle.element] : ELEMENTS_LORE.hydro;
  const winPct = stats.played > 0 ? Math.round((stats.won / stats.played) * 100) : 0;
  const maxDistVal = Math.max(1, ...stats.distribution);

  return (
    <div className="ruled-sheet">
      {/* ── Masthead ── */}
      <header className="almanac-masthead">
        <div>
          <div className="masthead-kicker">
            <span className="mono-tag mono-tag--accent">
              <ElementGlyph element={activePuzzle?.element ?? 'hydro'} size={14} />
              MODULE B · SKYGUESSR
            </span>
            {mode === 'daily' ? (
              <span className="mono-micro">
                DAILY #{dailyPuzzleNumber} · {dailyDateKey || 'UTC'} · ROLLOVER IN {countdown} UTC
              </span>
            ) : (
              <span className="mono-micro">
                ENDLESS ROUND #{endlessRoundCount} ·{' '}
                {endlessSource === 'live-snapshot' && snapshotGeneratedAt
                  ? `WAYFINDER SNAPSHOT (${formatSnapshotAge(snapshotGeneratedAt).toUpperCase()})`
                  : `${bank?.totalPuzzles ?? 366}-PUZZLE HISTORICAL BANK`}
              </span>
            )}
          </div>

          <h1 className="masthead-element">
            SKYGUESSR <span className="masthead-element__nation">/ Mystery Sky</span>
          </h1>
          <p className="mono-micro" style={{ margin: '0.45rem 0 0' }}>
            Identify the real-world city hidden behind this Teyvat sky in 7 elemental guesses — zero live weather API calls from your browser.
          </p>
        </div>

        <div className="skyguessr-head-controls">
          <div className="skyguessr-mode-switch" role="tablist" aria-label="Game mode">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'daily'}
              className={`skyguessr-mode-btn ${mode === 'daily' ? 'skyguessr-mode-btn--active' : ''}`}
              onClick={() => setMode('daily')}
            >
              Daily #{dailyPuzzleNumber}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'endless'}
              className={`skyguessr-mode-btn ${mode === 'endless' ? 'skyguessr-mode-btn--active' : ''}`}
              onClick={() => setMode('endless')}
            >
              Endless
            </button>
          </div>
          <button
            type="button"
            className="tactile-btn"
            onClick={() => setStatsOpen(true)}
            aria-label="Open Skyguessr statistics"
          >
            Stats · {stats.currentStreak} Streak
          </button>
          <button
            type="button"
            className="tactile-btn"
            onClick={() => setTutorialOpen(true)}
            aria-label="How to play Skyguessr"
          >
            How to Play ?
          </button>
        </div>
      </header>

      {/* ── Endless Mode Pool Controls ── */}
      {mode === 'endless' && (
        <div className="label-bar skyguessr-endless-bar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <span>ENDLESS SOURCE:</span>
            <button
              type="button"
              className={`skyguessr-mini-pill ${
                endlessSource === 'bank' ? 'skyguessr-mini-pill--active' : ''
              }`}
              onClick={() => setEndlessSource('bank')}
            >
              Historical Bank ({bank?.totalPuzzles ?? 366})
            </button>
            <button
              type="button"
              className={`skyguessr-mini-pill ${
                endlessSource === 'live-snapshot' ? 'skyguessr-mini-pill--active' : ''
              }`}
              onClick={() => setEndlessSource('live-snapshot')}
              disabled={snapshotPool.length === 0}
            >
              Wayfinder Snapshot ({snapshotPool.length})
            </button>
          </div>
          <button
            type="button"
            className="skyguessr-mini-pill skyguessr-mini-pill--active"
            onClick={() => startNewEndlessRound()}
          >
            New Mystery Sky →
          </button>
        </div>
      )}

      {/* ── Loading / Error States ── */}
      {(loading || !initialized) && !error && (
        <section className="ruled-row">
          <div className="ruled-cell">
            <p className="mono-micro">Loading pre-generated static Skyguessr puzzle bank…</p>
          </div>
        </section>
      )}

      {error && (
        <section className="ruled-row">
          <div className="ruled-cell" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
            <p className="lore-prose" style={{ margin: 0 }}>{error}</p>
            <button type="button" className="tactile-btn tactile-btn--accent" onClick={() => void init()}>
              Retry Load
            </button>
          </div>
        </section>
      )}

      {initialized && activePuzzle && targetCity && (
        <>
          {/* ── 7-Element Guess Glyph Strip ── */}
          <section className="ruled-row" aria-label="Seven elemental guess slots">
            <div className="ruled-cell ruled-cell--dotted">
              <div className="cell-head">
                <span className="mono-micro">
                  SEVEN ELEMENTAL ATTEMPTS · EACH WRONG GUESS REVEALS DISTANCE, BEARING & ONE NEW CLUE
                </span>
                <span className="mono-micro">
                  {activeStatus === 'playing'
                    ? `${MAX_GUESSES - activeGuesses.length} ${
                        MAX_GUESSES - activeGuesses.length === 1 ? 'GUESS' : 'GUESSES'
                      } REMAINING`
                    : activeStatus === 'won'
                    ? `SOLVED IN ${activeGuesses.length}/${MAX_GUESSES}`
                    : `UNSOLVED (0/${MAX_GUESSES})`}
                </span>
              </div>
              <ol className="skyguessr-glyph-strip">
                {GUESS_ELEMENTS.map((elId, idx) => {
                  const guess = activeGuesses[idx];
                  const isCurrent = activeStatus === 'playing' && idx === activeGuesses.length;
                  const meta = ELEMENTS_LORE[elId];
                  return (
                    <li
                      key={elId}
                      className={`skyguessr-glyph-slot ${
                        guess ? `skyguessr-glyph-slot--${guess.proximity}` : ''
                      } ${isCurrent ? 'skyguessr-glyph-slot--current' : ''}`}
                    >
                      <span className="skyguessr-glyph-slot__num">0{idx + 1}</span>
                      <ElementGlyph element={elId} size={18} />
                      <span className="skyguessr-glyph-slot__name">{meta.name}</span>
                      <span className="skyguessr-glyph-slot__meta">
                        {guess
                          ? guess.isCorrect
                            ? '✦ EXACT'
                            : `${formatDistance(guess.distanceKm, units)} ${guess.compassArrow}`
                          : isCurrent
                          ? 'ACTIVE'
                          : 'SEALED'}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </div>
          </section>

          {/* ── HERO SPLIT: Spoiler-Free Mystery Sky Stage + Guess & Hint Ledger ── */}
          <section className="ruled-row ruled-row--hero" aria-label="Mystery sky and clues">
            {/* Left: Living WebGL Sky Window (STRICTLY NO COORDINATES OR CITY LEAKAGE) */}
            <div
              className="ruled-cell"
              style={{ padding: 0 }}
              onMouseMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                setPointer({
                  x: ((e.clientX - rect.left) / rect.width - 0.5) * 2,
                  y: ((e.clientY - rect.top) / rect.height - 0.5) * 2,
                });
              }}
              onMouseLeave={() => setPointer({ x: 0, y: 0 })}
            >
              <div className="sky-stage skyguessr-stage">
                <div className="sky-stage__photo-wrap" aria-hidden="true">
                  <img
                    key={`${activePuzzle.element}-${activePuzzle.cityId}-${mode}`}
                    src={elemMeta.sceneImageUrl}
                    alt=""
                    className={`sky-stage__photo sky-stage__photo--${
                      activePuzzle.isDay ? 'day' : 'night'
                    }`}
                    style={{
                      transform: `translate3d(${(pointer.x * -10).toFixed(1)}px, ${(
                        pointer.y * -6
                      ).toFixed(1)}px, 0) scale(1.06)`,
                    }}
                  />
                  <div
                    className={`sky-stage__grade sky-stage__grade--${
                      activePuzzle.isDay ? 'day' : 'night'
                    }`}
                  />
                </div>

                <SkyWindowCanvas
                  element={activePuzzle.element}
                  solarElevation={sceneUniforms.solarElevation}
                  cloudCover={sceneUniforms.cloudCover}
                  rainIntensity={sceneUniforms.rainIntensity}
                  snowIntensity={sceneUniforms.snowIntensity}
                  windSlant={sceneUniforms.windSlant}
                  windSpeedFactor={sceneUniforms.windSpeedFactor}
                  fogDensity={sceneUniforms.fogDensity}
                  moonPhase={0.35}
                  pointerX={pointer.x}
                  pointerY={pointer.y}
                />

                {/* Spoiler-Free Drafting Reticle (no lat/lon readout!) */}
                <svg
                  viewBox="0 0 1200 680"
                  preserveAspectRatio="xMidYMid slice"
                  className="sky-stage__reticle"
                  aria-hidden="true"
                >
                  <circle
                    cx="920"
                    cy="210"
                    r="150"
                    fill="none"
                    stroke="rgba(244, 240, 232, 0.24)"
                    strokeWidth="1"
                  />
                  <circle
                    cx="920"
                    cy="210"
                    r="188"
                    fill="none"
                    stroke="rgba(244, 240, 232, 0.14)"
                    strokeWidth="0.8"
                    strokeDasharray="3 7"
                  />
                  <line
                    x1="40"
                    y1="440"
                    x2="1160"
                    y2="440"
                    stroke="rgba(244, 240, 232, 0.16)"
                    strokeWidth="0.9"
                    strokeDasharray="4 6"
                  />
                  <text
                    x="1055"
                    y="430"
                    fill="rgba(244, 240, 232, 0.72)"
                    fontSize="12"
                    fontFamily="'Space Mono', monospace"
                    letterSpacing="0.08em"
                  >
                    {activeStatus === 'playing'
                      ? '??.??° · ???.??°'
                      : `${targetCity.lat.toFixed(2)}° · ${targetCity.lon.toFixed(2)}°`}
                  </text>
                </svg>

                {/* Screen-reader accessible description — strictly spoiler-free */}
                <p className="sr-only" aria-live="polite">
                  {buildMysterySceneDescription(activePuzzle)}
                </p>

                {/* Top Glass HUD */}
                <div className="sky-stage__hud-top">
                  <div className="sky-lens">
                    <span className="sky-lens__label">
                      {activePuzzle.element.toUpperCase()} SKY · {elemMeta.nation.toUpperCase()}
                    </span>
                    <span className="sky-lens__value">
                      {activePuzzle.conditions}
                      {activePuzzle.reaction ? ` · ${activePuzzle.reaction}` : ''}
                    </span>
                  </div>
                  <div className="sky-lens sky-lens--compact">
                    <span className="sky-lens__label">TIER</span>
                    <span className="sky-lens__value" style={{ textTransform: 'uppercase' }}>
                      {activePuzzle.difficulty}
                    </span>
                  </div>
                </div>

                {/* Bottom Glass HUD */}
                <div className="sky-stage__hud-bottom">
                  <div className="sky-lens">
                    <span className="sky-lens__label">
                      {activeStatus === 'playing'
                        ? 'UNIDENTIFIED OBSERVATORY'
                        : activeStatus === 'won'
                        ? 'SKY IDENTIFIED'
                        : 'REVEALED OBSERVATORY'}
                    </span>
                    <span className="sky-lens__value">
                      {activeStatus === 'playing'
                        ? `${activePuzzle.isDay ? 'Daylight' : 'Nighttime'} sky · Submit a city to narrow coordinates`
                        : `${targetCity.name}, ${targetCity.country} · Observed ${activePuzzle.observedDate} (${activePuzzle.localTime})`}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Guess Input / Result Card + Escalating 7-Hint Ladder */}
            <aside className="ruled-cell" style={{ padding: 0 }} aria-label="Guess console and hints">
              <div className="instrument-stack">
                {/* Top Block: Input OR End-of-Round Result Card */}
                {activeStatus === 'playing' ? (
                  <div className="instrument-block ruled-cell--instrument">
                    <div className="cell-head" style={{ borderColor: 'rgba(239,233,220,0.22)' }}>
                      <span className="mono-micro">
                        GUESS {activeGuesses.length + 1} OF {MAX_GUESSES} ·{' '}
                        {GUESS_ELEMENTS[activeGuesses.length]?.toUpperCase()} ATTEMPT
                      </span>
                      <span className="mono-micro">180 CURATED CITIES</span>
                    </div>

                    <form onSubmit={handleSubmitForm} className="skyguessr-form" autoComplete="off">
                      <label htmlFor="skyguessr-city-input" className="sr-only">
                        Guess a city name
                      </label>
                      <div className="skyguessr-combobox">
                        <input
                          ref={inputRef}
                          id="skyguessr-city-input"
                          type="text"
                          role="combobox"
                          aria-expanded={dropdownOpen && suggestions.length > 0}
                          aria-controls="skyguessr-city-listbox"
                          aria-autocomplete="list"
                          aria-activedescendant={
                            dropdownOpen && suggestions[activeIdx]
                              ? `skyguessr-opt-${suggestions[activeIdx].id}`
                              : undefined
                          }
                          className="skyguessr-input"
                          placeholder="Type a city (e.g. Reykjavik, Tokyo, Cairo)…"
                          value={query}
                          onFocus={() => setDropdownOpen(true)}
                          onBlur={() => window.setTimeout(() => setDropdownOpen(false), 160)}
                          onChange={(e) => {
                            setQuery(e.target.value);
                            setActiveIdx(0);
                            setDropdownOpen(true);
                            setFeedback(null);
                          }}
                          onKeyDown={handleKeyDown}
                        />
                        <button type="submit" className="tactile-btn tactile-btn--accent">
                          Guess →
                        </button>
                      </div>

                      {dropdownOpen && suggestions.length > 0 && (
                        <ul
                          id="skyguessr-city-listbox"
                          role="listbox"
                          className="skyguessr-dropdown"
                        >
                          {suggestions.map((city, idx) => (
                            <li
                              key={city.id}
                              id={`skyguessr-opt-${city.id}`}
                              role="option"
                              aria-selected={idx === activeIdx}
                            >
                              <button
                                type="button"
                                className={`skyguessr-option ${
                                  idx === activeIdx ? 'skyguessr-option--active' : ''
                                }`}
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  handleSelectCity(city);
                                }}
                                onMouseEnter={() => setActiveIdx(idx)}
                              >
                                <span className="skyguessr-option__city">{city.name}</span>
                                <span className="skyguessr-option__meta">
                                  {city.country} · {city.continent}
                                </span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}

                      {feedback && (
                        <p role="alert" className="skyguessr-feedback">
                          {feedback}
                        </p>
                      )}
                    </form>
                  </div>
                ) : (
                  <div className="instrument-block ruled-cell--instrument clip-reveal">
                    <div className="cell-head" style={{ borderColor: 'rgba(239,233,220,0.22)' }}>
                      <span className="mono-micro">
                        {activeStatus === 'won'
                          ? `✦ SOLVED IN ${activeGuesses.length} / ${MAX_GUESSES}`
                          : `ROUND COMPLETE · 0 / ${MAX_GUESSES}`}
                      </span>
                      <span className="mono-micro">
                        {mode === 'daily' ? `DAILY #${dailyPuzzleNumber}` : `ENDLESS #${endlessRoundCount}`}
                      </span>
                    </div>

                    <div className="skyguessr-result-card">
                      <div>
                        <span className="mono-micro" style={{ opacity: 0.72 }}>
                          THE MYSTERY SKY WAS
                        </span>
                        <h2 className="skyguessr-result-card__city">
                          {targetCity.name}, {targetCity.country}
                        </h2>
                        <p className="mono-micro" style={{ margin: '0.25rem 0 0', opacity: 0.85 }}>
                          {targetCity.continent} · {targetCity.climateZone} · Observed{' '}
                          {activePuzzle.observedDate} at {activePuzzle.localTime}
                        </p>
                        <p className="mono-micro" style={{ margin: '0.2rem 0 0', opacity: 0.85 }}>
                          {formatTemp(activePuzzle.tempC, units)} · {activePuzzle.humidity}% RH ·{' '}
                          {formatWind(activePuzzle.windKmh, units)} · {activePuzzle.conditions}
                        </p>
                      </div>

                      {/* Spoiler-free 7-element visual summary grid */}
                      <div className="skyguessr-result-dots" aria-label="Guess proximity summary">
                        {GUESS_ELEMENTS.map((elId, idx) => {
                          const g = activeGuesses[idx];
                          return (
                            <span
                              key={elId}
                              className={`skyguessr-result-dot ${
                                g ? `skyguessr-result-dot--${g.proximity}` : ''
                              }`}
                              title={
                                g
                                  ? `${ELEMENTS_LORE[elId].name}: ${proximityLabel(g.proximity)}`
                                  : 'Unused attempt'
                              }
                            >
                              <ElementGlyph element={elId} size={14} />
                            </span>
                          );
                        })}
                      </div>

                      <div className="skyguessr-result-actions">
                        <button
                          type="button"
                          className="tactile-btn tactile-btn--accent"
                          onClick={() => void handleCopyShare()}
                        >
                          {copied ? 'Copied Spoiler-Free Grid!' : 'Copy Share Result'}
                        </button>
                        <button
                          type="button"
                          className="tactile-btn"
                          onClick={handleFastTravelAnswer}
                        >
                          Live Weather <ArrowNE size={11} />
                        </button>
                        {mode === 'daily' ? (
                          <button
                            type="button"
                            className="tactile-btn"
                            onClick={() => setMode('endless')}
                          >
                            Play Endless →
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="tactile-btn"
                            onClick={() => startNewEndlessRound()}
                          >
                            Next Mystery Sky →
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* Bottom Block: Escalating 7-Hint Ledger */}
                <div className="instrument-block ruled-cell--dotted">
                  <div className="cell-head">
                    <span className="mono-micro">ESCALATING FIELD CLUES</span>
                    <span className="mono-micro">
                      {Math.min(
                        MAX_GUESSES,
                        activeStatus === 'playing' ? activeGuesses.length + 1 : MAX_GUESSES
                      )}{' '}
                      / {MAX_GUESSES} UNLOCKED
                    </span>
                  </div>

                  <ol className="skyguessr-hint-list" aria-live="polite">
                    {hints.map((h) => {
                      const unlocked =
                        activeStatus !== 'playing' ||
                        activeGuesses.length >= h.unlocksAfterGuesses;
                      return (
                        <li
                          key={h.step}
                          className={`skyguessr-hint-item ${
                            unlocked ? 'skyguessr-hint-item--open clip-reveal' : ''
                          }`}
                        >
                          <div className="skyguessr-hint-item__head">
                            <span className="skyguessr-hint-item__label">
                              <ElementGlyph element={h.elementId} size={13} />
                              {h.label}
                            </span>
                            <span className="mono-micro">
                              {unlocked ? 'UNLOCKED' : 'SEALED'}
                            </span>
                          </div>
                          <p className="skyguessr-hint-item__val">
                            {unlocked ? h.value : h.lockedText}
                          </p>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              </div>
            </aside>
          </section>

          {/* ── Band Divider ── */}
          <div className="band-divider" aria-hidden="true">
            <div className="band-divider__track">
              <span className="band-divider__outline">SKYGUESSR LOG</span>
              <FourPointStar size={14} />
              <span className="band-divider__solid">{elemMeta.name}</span>
              <FourPointStar size={14} />
              <span className="band-divider__outline">DISTANCE & BEARING</span>
              <FourPointStar size={14} />
              <span className="band-divider__solid">ZERO RUNTIME API</span>
            </div>
          </div>

          {/* ── Guess History Ledger ── */}
          <section className="ruled-row" aria-label="Submitted guesses ledger">
            <div className="ruled-cell">
              <div className="cell-head">
                <span className="mono-micro">TELEMETRY GUESS LEDGER</span>
                <span className="mono-micro">
                  {activeGuesses.length} / {MAX_GUESSES} RECORDED
                </span>
              </div>

              {activeGuesses.length === 0 ? (
                <p className="lore-prose" style={{ margin: '0.25rem 0 0', fontSize: '0.96rem' }}>
                  No guesses logged yet. Study the Teyvat sky scene above — note its element, light phase, cloud cover, and precipitation — then pick your opening city to triangulate distance and compass bearing.
                </p>
              ) : (
                <div className="skyguessr-guess-table" role="table" aria-label="Your guesses">
                  {activeGuesses.map((g) => {
                    const guessedCity = CITY_BY_ID[g.cityId];
                    if (!guessedCity) return null;
                    return (
                      <div
                        key={g.cityId}
                        role="row"
                        className={`skyguessr-guess-row skyguessr-guess-row--${g.proximity} clip-reveal`}
                      >
                        <div role="cell" className="skyguessr-guess-row__idx">
                          <ElementGlyph element={g.elementGlyph} size={16} />
                          <span>0{g.guessNumber}</span>
                        </div>
                        <div role="cell" className="skyguessr-guess-row__city">
                          <strong>{guessedCity.name}</strong>
                          <span className="mono-micro">
                            {guessedCity.country} · {guessedCity.continent}
                          </span>
                        </div>
                        <div role="cell" className="skyguessr-guess-row__dist">
                          {g.isCorrect ? '0 km' : formatDistance(g.distanceKm, units)}
                        </div>
                        <div role="cell" className="skyguessr-guess-row__dir">
                          <span className="skyguessr-compass-arrow" aria-hidden="true">
                            {g.compassArrow}
                          </span>
                          <span>{g.isCorrect ? 'EXACT SKY' : g.compassLabel}</span>
                        </div>
                        <div role="cell" className="skyguessr-guess-row__tier">
                          <span className={`skyguessr-tier-pill skyguessr-tier-pill--${g.proximity}`}>
                            {proximityLabel(g.proximity)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          {/* ── Attribution & Zero-API Notice ── */}
          <section className="ruled-row">
            <div
              className="ruled-cell"
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.75rem',
              }}
            >
              <span className="mono-micro">
                <a
                  href="https://open-meteo.com/"
                  target="_blank"
                  rel="noreferrer"
                  style={{ color: 'var(--accent)' }}
                >
                  Weather data by Open-Meteo.com
                </a>{' '}
                (CC BY 4.0) · City index via{' '}
                <a
                  href="https://www.geonames.org/"
                  target="_blank"
                  rel="noreferrer"
                  style={{ color: 'var(--accent)' }}
                >
                  GeoNames.org
                </a>{' '}
                (CC BY 4.0)
              </span>
              <span className="mono-micro">
                DAILY ROLLOVER: 00:00 UTC · 100% STATIC PUZZLE DATA (0 LIVE VISITOR CALLS)
              </span>
            </div>
          </section>
        </>
      )}

      {/* ── First-Time Tutorial Modal ── */}
      {tutorialOpen && (
        <div
          className="search-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="skyguessr-help-title"
          onClick={dismissTutorial}
        >
          <div className="search-panel" onClick={(e) => e.stopPropagation()}>
            <div className="search-panel__bar">
              <span id="skyguessr-help-title">HOW TO PLAY · SKYGUESSR</span>
              <button
                type="button"
                onClick={dismissTutorial}
                style={{
                  background: 'none',
                  border: '1px solid currentColor',
                  borderRadius: '999px',
                  padding: '0.1rem 0.55rem',
                  cursor: 'pointer',
                  fontSize: '0.68rem',
                }}
              >
                ESC / CLOSE
              </button>
            </div>
            <div className="search-panel__body">
              <p className="lore-prose" style={{ marginTop: 0, fontSize: '0.96rem' }}>
                A real-world city’s weather has been translated into a living Teyvat sky. You have{' '}
                <strong>7 elemental guesses</strong> to identify the city.
              </p>
              <ul className="skyguessr-help-list">
                <li>
                  <strong>Distance & Compass:</strong> Every wrong guess reveals the exact great-circle distance and 8-way compass direction toward the mystery city.
                </li>
                <li>
                  <strong>7-Step Hint Ladder:</strong> Start with the sky scene alone. Each miss unlocks a sharper clue — Temperature & Humidity → Local Hour & Hemisphere → Continent → Climate & Population → Language & Country Code → First Letter & Full Country Name on Guess 7.
                </li>
                <li>
                  <strong>Daily vs. Endless:</strong> Everyone worldwide gets the same Daily Puzzle, rolling over cleanly at <strong>00:00 UTC</strong>. Switch to Endless Mode anytime for unlimited rounds.
                </li>
                <li>
                  <strong>Zero Live API Calls:</strong> All puzzles are served from static pre-generated historical weather data and the Wayfinder snapshot.
                </li>
              </ul>
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1rem' }}>
                <button
                  type="button"
                  className="tactile-btn tactile-btn--accent"
                  onClick={dismissTutorial}
                >
                  Begin Observing →
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Statistics Modal ── */}
      {statsOpen && (
        <div
          className="search-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="skyguessr-stats-title"
          onClick={() => setStatsOpen(false)}
        >
          <div className="search-panel" onClick={(e) => e.stopPropagation()}>
            <div className="search-panel__bar">
              <span id="skyguessr-stats-title">ARCHIVIST RECORD · SKYGUESSR STATS</span>
              <button
                type="button"
                onClick={() => setStatsOpen(false)}
                style={{
                  background: 'none',
                  border: '1px solid currentColor',
                  borderRadius: '999px',
                  padding: '0.1rem 0.55rem',
                  cursor: 'pointer',
                  fontSize: '0.68rem',
                }}
              >
                ESC / CLOSE
              </button>
            </div>
            <div className="search-panel__body">
              <div className="skyguessr-stats-kpis">
                <div className="skyguessr-kpi">
                  <span className="skyguessr-kpi__val">{stats.played}</span>
                  <span className="mono-micro">DAILY PLAYED</span>
                </div>
                <div className="skyguessr-kpi">
                  <span className="skyguessr-kpi__val">{winPct}%</span>
                  <span className="mono-micro">WIN RATE</span>
                </div>
                <div className="skyguessr-kpi">
                  <span className="skyguessr-kpi__val">{stats.currentStreak}</span>
                  <span className="mono-micro">STREAK</span>
                </div>
                <div className="skyguessr-kpi">
                  <span className="skyguessr-kpi__val">{stats.maxStreak}</span>
                  <span className="mono-micro">BEST STREAK</span>
                </div>
              </div>

              <div className="cell-head" style={{ marginTop: '1rem' }}>
                <span className="mono-micro">DAILY GUESS DISTRIBUTION (1–7)</span>
                <span className="mono-micro">NEXT PUZZLE: {countdown} UTC</span>
              </div>
              <div className="score-bars" style={{ marginTop: '0.5rem' }}>
                {stats.distribution.map((cnt, idx) => {
                  const pct = Math.max(4, Math.round((cnt / maxDistVal) * 100));
                  return (
                    <div key={idx} className="score-bar-row">
                      <span>
                        0{idx + 1} · {GUESS_ELEMENTS[idx].slice(0, 3).toUpperCase()}
                      </span>
                      <div className="score-bar-track">
                        <div className="score-bar-fill" style={{ width: `${pct}%` }} />
                      </div>
                      <span style={{ textAlign: 'right' }}>{cnt}</span>
                    </div>
                  );
                })}
              </div>

              <div
                style={{
                  marginTop: '1rem',
                  paddingTop: '0.75rem',
                  borderTop: '1px dashed var(--rule)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '0.5rem',
                }}
              >
                <span className="mono-micro">
                  ENDLESS RECORD: {stats.endlessWon}/{stats.endlessPlayed} WON · BEST STREAK{' '}
                  {stats.endlessBestStreak}
                </span>
                <span className="mono-micro">STORED LOCALLY ONLY</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
