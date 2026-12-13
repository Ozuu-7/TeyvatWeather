import React from 'react';
import type { ElementId, MoonInfo, SolarInfo } from '@/modules/almanac/types';

export const FourPointStar: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 1.5C12.7 7.8 16.2 11.3 22.5 12C16.2 12.7 12.7 16.2 12 22.5C11.3 16.2 7.8 12.7 1.5 12C7.8 11.3 11.3 7.8 12 1.5Z" />
  </svg>
);

/** Ornate Genshin-inspired Primogem & Celestia Astrolabe brand emblem */
export const TeyvatEmblem: React.FC<{ size?: number }> = ({ size = 32 }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
    {/* Outer Astrolabe Medallion Ring */}
    <circle cx="32" cy="32" r="29" stroke="var(--accent-secondary)" strokeWidth="1.8" />
    <circle cx="32" cy="32" r="23.5" stroke="currentColor" strokeOpacity="0.4" strokeWidth="1.1" strokeDasharray="3 2.6" />
    {/* Diagonal celestial compass rays */}
    <path
      d="M17 17L47 47M47 17L17 47"
      stroke="var(--accent-secondary)"
      strokeOpacity="0.7"
      strokeWidth="1.25"
      strokeLinecap="round"
    />
    {/* Golden 4-point Celestia outer star */}
    <path
      d="M32 4C34.4 20.4 43.6 29.6 60 32C43.6 34.4 34.4 43.6 32 60C29.6 43.6 20.4 34.4 4 32C20.4 29.6 29.6 20.4 32 4Z"
      fill="var(--accent-secondary)"
      fillOpacity="0.24"
      stroke="var(--accent-secondary)"
      strokeWidth="1.6"
    />
    {/* Faceted Primogem elemental crystal */}
    <path
      d="M32 11.5C34 23.5 40.5 30 52.5 32C40.5 34 34 40.5 32 52.5C30 40.5 23.5 34 11.5 32C23.5 30 30 23.5 32 11.5Z"
      fill="currentColor"
    />
    {/* Inner diamond facet & core */}
    <polygon points="32,22.5 41.5,32 32,41.5 22.5,32" fill="var(--paper-raised)" fillOpacity="0.82" />
    <polygon points="32,26.8 37.2,32 32,37.2 26.8,32" fill="var(--accent-secondary)" />
  </svg>
);

export const ArrowNE: React.FC<{ size?: number }> = ({ size = 13 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
    <path d="M4.5 11.5L11.5 4.5M5.5 4.5H11.5V10.5" strokeLinecap="square" />
  </svg>
);

/** Original geometric elemental glyphs — zero emojis, zero stock icon packs */
export const ElementGlyph: React.FC<{ element: ElementId; size?: number }> = ({
  element,
  size = 24,
}) => {
  switch (element) {
    case 'hydro':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.65" aria-hidden="true">
          <path d="M16 4C16 4 24.5 13.5 24.5 19.2C24.5 24 20.7 27.8 16 27.8C11.3 27.8 7.5 24 7.5 19.2C7.5 13.5 16 4 16 4Z" />
          <circle cx="16" cy="19.5" r="3.6" />
          <path d="M11 19.5H21M16 14V25" strokeOpacity="0.65" />
        </svg>
      );
    case 'electro':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.65" aria-hidden="true">
          <circle cx="16" cy="16" r="11" strokeDasharray="3 2.5" />
          <path d="M18.5 6.5L11 17H16.5L13.5 25.5L21 15H15.5L18.5 6.5Z" fill="currentColor" fillOpacity="0.18" />
        </svg>
      );
    case 'cryo':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.65" aria-hidden="true">
          <path d="M16 4V28M5.6 10L26.4 22M26.4 10L5.6 22" />
          <polygon points="16,10.5 20.8,13.2 20.8,18.8 16,21.5 11.2,18.8 11.2,13.2" fill="currentColor" fillOpacity="0.16" />
        </svg>
      );
    case 'pyro':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.65" aria-hidden="true">
          <path d="M16 4.5C19.5 10 24 13.5 24 19.2C24 23.8 20.4 27.5 16 27.5C11.6 27.5 8 23.8 8 19.2C8 15.2 10.6 12.2 12.4 10.2C12.2 13.2 14 14.5 15 14.5C14.2 11.2 15.2 7.5 16 4.5Z" fill="currentColor" fillOpacity="0.16" />
          <circle cx="16" cy="20.5" r="2.6" />
        </svg>
      );
    case 'anemo':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.65" aria-hidden="true">
          <path d="M5 13H20C22.5 13 24.5 11.2 24.5 9C24.5 6.8 22.5 5.2 20.2 5.5" strokeLinecap="round" />
          <path d="M4 18.5H23.5C26 18.5 27.5 20.3 27.5 22.4C27.5 24.5 25.5 26 23.2 25.8" strokeLinecap="round" />
          <path d="M8 23.5H17" strokeLinecap="round" />
        </svg>
      );
    case 'dendro':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.65" aria-hidden="true">
          <path d="M16 27C16 27 7.5 22 7.5 13.5C7.5 8.5 12 5 16 5C20 5 24.5 8.5 24.5 13.5C24.5 22 16 27 16 27Z" fill="currentColor" fillOpacity="0.14" />
          <path d="M16 8.5V26M16 14L20.5 11M16 18.5L11.5 15.5" />
        </svg>
      );
    case 'geo':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.65" aria-hidden="true">
          <polygon points="16,4 27,16 16,28 5,16" fill="currentColor" fillOpacity="0.14" />
          <polygon points="16,10 21.5,16 16,22 10.5,16" />
        </svg>
      );
  }
};

/** Circular archival stamp seal (inspired by Bloom Coffee Journal reference) */
export const StampSeal: React.FC<{
  topText?: string;
  bottomText?: string;
  centerCode: string;
}> = ({
  topText = 'TEYVAT WEATHER · LIVE SKY',
  bottomText = 'FAN INTERPRETATION · CC BY 4.0',
  centerCode,
}) => (
  <svg className="stamp-seal" viewBox="0 0 120 120" aria-hidden="true">
    <defs>
      <path id="stampTopArc" d="M 18,60 A 42,42 0 1,1 102,60" />
      <path id="stampBotArc" d="M 102,60 A 42,42 0 1,1 18,60" />
    </defs>
    <circle cx="60" cy="60" r="54" fill="none" stroke="currentColor" strokeWidth="1.75" />
    <circle cx="60" cy="60" r="49" fill="none" stroke="currentColor" strokeWidth="0.9" strokeDasharray="3 2.5" />
    <circle cx="60" cy="60" r="28" fill="none" stroke="currentColor" strokeWidth="1.25" />
    <text fontSize="7.4" fontFamily="Space Mono, monospace" fontWeight="700" fill="currentColor" letterSpacing="1.2">
      <textPath href="#stampTopArc" startOffset="50%" textAnchor="middle">
        {topText}
      </textPath>
    </text>
    <text fontSize="6.7" fontFamily="Space Mono, monospace" fill="currentColor" letterSpacing="0.9">
      <textPath href="#stampBotArc" startOffset="50%" textAnchor="middle">
        {bottomText}
      </textPath>
    </text>
    <text
      x="60"
      y="64"
      textAnchor="middle"
      fontSize="13"
      fontFamily="Silkscreen, monospace"
      fontWeight="700"
      fill="currentColor"
    >
      {centerCode}
    </text>
  </svg>
);

/**
 * Radial Astrolabe & Wind-Azimuth Instrument Dial
 * Inspired directly by Uploaded Images 1 ("SPACE" orbital rings) & 3 (concentric telemetry arcs)
 */
export const AstroDial: React.FC<{
  windDeg: number;
  windKmh: number;
  solar: SolarInfo;
  moon: MoonInfo;
}> = ({ windDeg, windKmh, solar, moon }) => {
  const solarArcLen = 2 * Math.PI * 56;
  const solarFill = Math.max(0.06, Math.min(1, solar.daylightProgress)) * solarArcLen;
  const moonArcLen = 2 * Math.PI * 41;
  const moonFill = Math.max(0.06, moon.illuminationPct / 100) * moonArcLen;

  return (
    <svg viewBox="0 0 160 160" width="150" height="150" role="img" aria-label={`Wind azimuth ${Math.round(windDeg)} degrees, lunar illumination ${moon.illuminationPct}%`}>
      {/* Outer tick ring */}
      <circle cx="80" cy="80" r="70" fill="none" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1" strokeDasharray="2 5.3" />
      <circle cx="80" cy="80" r="56" fill="none" stroke="currentColor" strokeOpacity="0.16" strokeWidth="8" />
      {/* Solar Daylight Arc */}
      <circle
        cx="80"
        cy="80"
        r="56"
        fill="none"
        stroke="var(--accent)"
        strokeWidth="8"
        strokeLinecap="round"
        strokeDasharray={`${solarFill} ${solarArcLen}`}
        transform="rotate(-90 80 80)"
      />
      {/* Lunar Illumination Inner Arc */}
      <circle cx="80" cy="80" r="41" fill="none" stroke="currentColor" strokeOpacity="0.15" strokeWidth="6" />
      <circle
        cx="80"
        cy="80"
        r="41"
        fill="none"
        stroke="var(--accent-secondary)"
        strokeWidth="6"
        strokeLinecap="round"
        strokeDasharray={`${moonFill} ${moonArcLen}`}
        transform="rotate(-90 80 80)"
      />
      {/* Cardinal Labels */}
      <text x="80" y="13" textAnchor="middle" fontSize="8" fontFamily="Space Mono, monospace" fill="currentColor" opacity="0.7">N</text>
      <text x="148" y="83" textAnchor="middle" fontSize="8" fontFamily="Space Mono, monospace" fill="currentColor" opacity="0.7">E</text>
      <text x="80" y="154" textAnchor="middle" fontSize="8" fontFamily="Space Mono, monospace" fill="currentColor" opacity="0.7">S</text>
      <text x="12" y="83" textAnchor="middle" fontSize="8" fontFamily="Space Mono, monospace" fill="currentColor" opacity="0.7">W</text>
      {/* Wind Azimuth Pointer */}
      <g transform={`rotate(${windDeg} 80 80)`}>
        <line x1="80" y1="80" x2="80" y2="26" stroke="currentColor" strokeWidth="1.75" />
        <polygon points="80,20 75.5,31 84.5,31" fill="var(--accent)" />
      </g>
      {/* Center Telemetry Core */}
      <circle cx="80" cy="80" r="22" fill="#14110f" stroke="currentColor" strokeWidth="1.25" />
      <text x="80" y="79" textAnchor="middle" fontSize="11.5" fontFamily="Silkscreen, monospace" fill="#efe9dc">
        {Math.round(windKmh)}
      </text>
      <text x="80" y="90" textAnchor="middle" fontSize="6.5" fontFamily="Space Mono, monospace" fill="#b5aca0">
        KM/H
      </text>
    </svg>
  );
};

/**
 * Drafting Orbital Reticle Framing the Living Sky Window
 * Echoes Uploaded Image 1 ("SPACE" orbital chart hairlines & radial ticks)
 */
export const OrbitalReticleOverlay: React.FC<{ lat: number; lon: number }> = ({ lat, lon }) => (
  <svg className="sky-stage__reticle" viewBox="0 0 900 520" preserveAspectRatio="none" aria-hidden="true">
    <line x1="0" y1="386" x2="900" y2="386" stroke="#efe9dc" strokeOpacity="0.22" strokeWidth="1" strokeDasharray="4 5" />
    <circle cx="645" cy="175" r="145" fill="none" stroke="#efe9dc" strokeOpacity="0.16" strokeWidth="1" />
    <circle cx="645" cy="175" r="220" fill="none" stroke="#efe9dc" strokeOpacity="0.1" strokeWidth="1" strokeDasharray="3 6" />
    <line x1="645" y1="15" x2="645" y2="386" stroke="#efe9dc" strokeOpacity="0.12" strokeWidth="1" />
    <text x="884" y="378" textAnchor="end" fontSize="9.5" fontFamily="Space Mono, monospace" fill="#efe9dc" fillOpacity="0.62">
      {`${lat.toFixed(2)}°N · ${lon.toFixed(2)}°E`}
    </text>
  </svg>
);

/**
 * Original Engraved / Cross-Hatched Fontaine Landmark Horizon Plate
 * Palais Mermonia domes, stepped aqueduct arches, Opera Epiclese spire & Mont Automnequi hills.
 * Layered with pointer parallax over the living Three.js sky & water basin.
 */
export const FontaineEngravedPlate: React.FC<{
  pointerX: number;
  isNight: boolean;
}> = ({ pointerX, isNight }) => {
  const strokeMain = isNight ? '#d9d3c5' : '#18242c';
  const fillFar = isNight ? 'rgba(13, 24, 33, 0.72)' : 'rgba(22, 46, 61, 0.42)';
  const fillMid = isNight ? 'rgba(10, 18, 26, 0.88)' : 'rgba(18, 36, 48, 0.72)';
  const fillNear = isNight ? '#0a1219' : '#14232d';

  return (
    <div className="sky-stage__engraving" aria-hidden="true">
      <svg
        viewBox="0 0 1200 320"
        preserveAspectRatio="xMidYMax slice"
        style={{ width: '104%', height: '62%', display: 'block' }}
      >
        <defs>
          <pattern id="fontaineHatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(34)">
            <line x1="0" y1="0" x2="0" y2="7" stroke={strokeMain} strokeOpacity="0.34" strokeWidth="0.9" />
          </pattern>
          <pattern id="fontaineCrossHatch" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(-28)">
            <line x1="0" y1="0" x2="0" y2="9" stroke={strokeMain} strokeOpacity="0.24" strokeWidth="0.8" />
          </pattern>
        </defs>

        {/* Layer 1: Distant Mont Automnequi ridges (slow parallax) */}
        <g transform={`translate(${pointerX * -8}, 0)`}>
          <path
            d="M-40,248 L95,182 L210,206 L345,148 L475,186 L620,138 L770,174 L925,134 L1075,178 L1240,152 L1240,256 L-40,256 Z"
            fill={fillFar}
          />
          <path
            d="M-40,248 L95,182 L210,206 L345,148 L475,186 L620,138 L770,174 L925,134 L1075,178 L1240,152 L1240,256 L-40,256 Z"
            fill="url(#fontaineCrossHatch)"
            stroke={strokeMain}
            strokeOpacity="0.4"
            strokeWidth="1.1"
          />
        </g>

        {/* Layer 2: Court of Fontaine — Palais Mermonia Dome & Stepped Aqueducts (mid parallax) */}
        <g transform={`translate(${pointerX * -16}, 0)`}>
          {/* Elevated Plateau & Aqueduct Arches */}
          <path
            d="M120,252 L120,198 L275,198 L275,252 Z
               M275,212 L880,212 L880,252 L275,252 Z"
            fill={fillMid}
            stroke={strokeMain}
            strokeOpacity="0.55"
            strokeWidth="1.2"
          />
          {/* Engraved Aqueduct Arch Cutouts */}
          {[310, 368, 426, 484, 675, 733, 791, 842].map((x) => (
            <path
              key={x}
              d={`M${x},252 L${x},229 A16,16 0 0,1 ${x + 32},229 L${x + 32},252 Z`}
              fill={isNight ? '#102431' : '#7ba6ba'}
              fillOpacity="0.55"
              stroke={strokeMain}
              strokeOpacity="0.5"
              strokeWidth="1"
            />
          ))}

          {/* Palais Mermonia Central Fluted Conservatory Dome */}
          <path
            d="M525,212 L525,144 C525,94 635,94 635,144 L635,212 Z"
            fill={fillMid}
            stroke={strokeMain}
            strokeOpacity="0.72"
            strokeWidth="1.4"
          />
          <path
            d="M525,212 L525,144 C525,94 635,94 635,144 L635,212 Z"
            fill="url(#fontaineHatch)"
          />
          {/* Dome Ribs & Finial Spire */}
          <path d="M580,62 L580,212 M552,110 C546,144 546,178 546,212 M608,110 C614,144 614,178 614,212" stroke={strokeMain} strokeOpacity="0.55" strokeWidth="1.1" fill="none" />
          <circle cx="580" cy="79" r="6" fill="none" stroke="var(--accent-secondary)" strokeWidth="1.5" />
          <line x1="580" y1="54" x2="580" y2="73" stroke="var(--accent-secondary)" strokeWidth="1.6" />

          {/* Twin Side Pavilions & Opera Epiclese Clock-Spire */}
          <path
            d="M462,212 L462,164 L506,164 L506,212 M470,164 L484,132 L498,164"
            fill={fillMid}
            stroke={strokeMain}
            strokeOpacity="0.65"
            strokeWidth="1.2"
          />
          <path
            d="M654,212 L654,164 L698,164 L698,212 M662,164 L676,132 L690,164"
            fill={fillMid}
            stroke={strokeMain}
            strokeOpacity="0.65"
            strokeWidth="1.2"
          />
          {/* Warm lit conservatory windows at night/twilight */}
          {isNight &&
            [548, 566, 580, 594, 612, 480, 676].map((wx) => (
              <rect
                key={wx}
                x={wx - 2.5}
                y={wx === 480 || wx === 676 ? 176 : 158}
                width="5"
                height="13"
                rx="2.5"
                fill="#f0c874"
                fillOpacity="0.82"
              />
            ))}
        </g>

        {/* Layer 3: Foreground Stone Balustrade & Waterline Reflections */}
        <g transform={`translate(${pointerX * -24}, 0)`}>
          <path
            d="M-30,256 L185,232 L265,256 L920,256 L1010,230 L1230,256 L1230,264 L-30,264 Z"
            fill={fillNear}
            stroke={strokeMain}
            strokeOpacity="0.65"
            strokeWidth="1.2"
          />
          {/* Subtle architectural reflection lines in the basin below y=256 */}
          <g opacity="0.28" stroke={strokeMain} strokeWidth="1">
            <line x1="515" y1="274" x2="645" y2="274" />
            <line x1="538" y1="286" x2="622" y2="286" />
            <line x1="556" y1="298" x2="604" y2="298" />
          </g>
        </g>
      </svg>
    </div>
  );
};
