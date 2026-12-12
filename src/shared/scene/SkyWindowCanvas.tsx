import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { ElementId } from '@/modules/almanac/types';

export interface SkySceneProps {
  element: ElementId;
  /** -1 = midnight, 0 = horizon, +1 = solar noon */
  solarElevation: number;
  /** 0..1 */
  cloudCover: number;
  /** 0..1 normalized precipitation intensity */
  rainIntensity: number;
  /** 0..1 normalized snowfall intensity */
  snowIntensity: number;
  /** -1..1 horizontal wind slant */
  windSlant: number;
  /** 0.2..2.5 wind speed factor */
  windSpeedFactor: number;
  /** 0..1 mist/fog density */
  fogDensity: number;
  /** 0..1 synodic moon phase */
  moonPhase: number;
  /** Optional interactive pointer offset -1..1 */
  pointerX?: number;
  pointerY?: number;
}

const ELEMENT_TINTS: Record<ElementId, [number, number, number]> = {
  hydro: [0.16, 0.56, 0.76],
  electro: [0.46, 0.28, 0.66],
  cryo: [0.56, 0.78, 0.88],
  pyro: [0.85, 0.36, 0.18],
  anemo: [0.22, 0.66, 0.58],
  dendro: [0.34, 0.62, 0.3],
  geo: [0.76, 0.56, 0.26],
};

const VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  varying vec2 vUv;

  uniform float uTime;
  uniform vec2 uResolution;
  uniform float uSolarElev;
  uniform float uClouds;
  uniform float uRain;
  uniform float uSnow;
  uniform float uWindSlant;
  uniform float uWindSpeed;
  uniform float uFog;
  uniform float uMoonPhase;
  uniform vec3 uElementTint;
  uniform vec2 uPointer;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash12(i);
    float b = hash12(i + vec2(1.0, 0.0));
    float c = hash12(i + vec2(0.0, 1.0));
    float d = hash12(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 5; i++) {
      v += a * noise(p);
      p = rot * p * 2.02 + vec2(17.1, 31.7);
      a *= 0.5;
    }
    return v;
  }

  vec3 computeSkyGradient(vec2 uv, float elev, vec3 elemTint) {
    float dayT = smoothstep(-0.14, 0.28, elev);
    float twilightT = exp(-pow((elev - 0.01) / 0.17, 2.0));

    // Deep obsidian-teal night sky (never generic purple neon)
    vec3 nightZenith = vec3(0.035, 0.062, 0.095);
    vec3 nightHorizon = mix(vec3(0.08, 0.15, 0.21), elemTint * 0.34, 0.45);

    // Crisp painterly Fontaine daylight sky
    vec3 dayZenith = mix(vec3(0.11, 0.34, 0.52), elemTint * 0.72, 0.42);
    vec3 dayHorizon = mix(vec3(0.68, 0.79, 0.84), vec3(0.84, 0.80, 0.71), 0.32);

    // Warm golden-rose twilight band
    vec3 twiZenith = vec3(0.14, 0.20, 0.32);
    vec3 twiHorizon = vec3(0.86, 0.52, 0.33);

    vec3 zenith = mix(nightZenith, dayZenith, dayT);
    vec3 horizon = mix(nightHorizon, dayHorizon, dayT);
    zenith = mix(zenith, twiZenith, twilightT * 0.65);
    horizon = mix(horizon, twiHorizon, twilightT * 0.72);

    float hCurve = pow(clamp(1.0 - uv.y, 0.0, 1.0), 1.65);
    vec3 col = mix(zenith, horizon, hCurve);

    // Overcast desaturation when clouds are dense
    float overcast = smoothstep(0.45, 1.0, uClouds);
    float lum = dot(col, vec3(0.299, 0.587, 0.114));
    col = mix(col, vec3(lum * 0.88, lum * 0.94, lum * 1.0), overcast * 0.42);
    return col;
  }

  float rainLayer(vec2 uv, float scale, float speed, float slant, float t) {
    vec2 p = uv;
    p.x += p.y * slant;
    p *= vec2(scale, scale * 0.16);
    p.y += t * speed;
    vec2 id = floor(p);
    vec2 gv = fract(p) - 0.5;
    float rnd = hash12(id);
    float xOff = (rnd - 0.5) * 0.65;
    float streak = smoothstep(0.055, 0.0, abs(gv.x - xOff));
    float lengthMask = smoothstep(0.48, -0.25, gv.y) * smoothstep(-0.48, -0.05, gv.y);
    float active = step(0.42, fract(rnd * 27.3));
    return streak * lengthMask * active * (0.45 + 0.55 * rnd);
  }

  float snowLayer(vec2 uv, float scale, float t) {
    vec2 p = uv * scale;
    p.y += t * 0.42;
    p.x += sin(uv.y * 5.0 + t * 0.9) * 0.35 + uWindSlant * t * 0.6;
    vec2 id = floor(p);
    vec2 gv = fract(p) - 0.5;
    float rnd = hash12(id);
    vec2 offs = vec2(rnd - 0.5, fract(rnd * 19.3) - 0.5) * 0.55;
    float d = length(gv - offs);
    float flake = smoothstep(0.11, 0.02, d) * step(0.55, rnd);
    return flake;
  }

  void main() {
    vec2 uv = vUv;
    float aspect = uResolution.x / max(1.0, uResolution.y);
    vec2 parallax = uPointer * 0.018;

    float horizonY = 0.255;
    bool isWater = uv.y < horizonY;

    // Sample sky coords (mirrored + rippled if inside Fontaine reflecting basin)
    vec2 skyUv = uv;
    float rippleMask = 0.0;
    if (isWater) {
      float depth = (horizonY - uv.y) / horizonY;
      float wave = sin(uv.y * 145.0 - uTime * 2.6 + noise(vec2(uv.x * 16.0, uTime * 0.4)) * 5.0) * 0.0045 * (0.3 + depth);
      float wave2 = cos(uv.x * 48.0 + uTime * 1.4) * 0.002 * depth;
      skyUv.y = horizonY + (horizonY - uv.y) * 1.35 + wave;
      skyUv.x += wave + wave2;

      // Expanding raindrop rings on water surface
      if (uRain > 0.05) {
        vec2 wp = vec2(uv.x * aspect * 7.5, depth * 6.5);
        vec2 wid = floor(wp);
        vec2 wgv = fract(wp) - 0.5;
        float wr = hash12(wid);
        float age = fract(uTime * 0.65 + wr * 11.7);
        float rad = age * 0.45;
        float ring = smoothstep(0.032, 0.0, abs(length(wgv) - rad)) * (1.0 - age);
        rippleMask = ring * uRain * 0.55;
      }
    }

    vec2 adjSky = vec2((skyUv.x - 0.5) * aspect, (skyUv.y - horizonY) / (1.0 - horizonY));
    vec3 col = computeSkyGradient(vec2(skyUv.x, clamp((skyUv.y - horizonY) / (1.0 - horizonY), 0.0, 1.0)), uSolarElev, uElementTint);

    // ── Celestial Body: Sun (day/twilight) or Procedural Moon Phase Disc (night) ──
    float nightFactor = smoothstep(0.08, -0.18, uSolarElev);
    vec2 sunPos = vec2(0.28 + parallax.x * 1.6, clamp(0.16 + uSolarElev * 0.58, 0.06, 0.78) + parallax.y);
    vec2 moonPos = vec2(0.32 + parallax.x * 1.2, 0.68 + parallax.y);

    if (nightFactor < 0.96) {
      float sunD = length(adjSky - sunPos);
      float sunHalo = exp(-sunD * 3.4) * (1.0 - nightFactor) * (1.0 - uClouds * 0.55);
      float sunCore = smoothstep(0.082, 0.052, sunD) * (1.0 - nightFactor) * (1.0 - uClouds * 0.75);
      vec3 sunCol = mix(vec3(1.0, 0.62, 0.36), vec3(1.0, 0.96, 0.88), smoothstep(-0.02, 0.35, uSolarElev));
      col += sunCol * sunHalo * 0.55 + sunCol * sunCore * 0.85;
    }

    // Procedural Starfield + Accurate Moon Phase Disc
    if (nightFactor > 0.05) {
      vec2 starGrid = floor((adjSky + parallax * 0.4) * 115.0);
      vec2 starLocal = fract((adjSky + parallax * 0.4) * 115.0) - 0.5;
      float sr = hash12(starGrid);
      if (sr > 0.986) {
        float twinkle = 0.6 + 0.4 * sin(uTime * (1.5 + sr * 4.0) + sr * 80.0);
        float sDot = smoothstep(0.18, 0.02, length(starLocal));
        col += vec3(0.94, 0.92, 0.86) * sDot * twinkle * nightFactor * (1.0 - uClouds * 0.82) * 0.9;
      }

      // Moon disc with synodic shadow terminator
      vec2 mp = (adjSky - moonPos) / 0.072;
      float md = length(mp);
      float moonGlow = exp(-length(adjSky - moonPos) * 5.2) * nightFactor * (1.0 - uClouds * 0.5);
      col += vec3(0.75, 0.86, 0.95) * moonGlow * 0.38;
      if (md < 1.0) {
        float z = sqrt(max(0.0, 1.0 - md * md));
        vec3 nrm = vec3(mp.x, mp.y, z);
        float phaseAngle = (uMoonPhase - 0.5) * 6.2831853;
        vec3 lightDir = normalize(vec3(sin(phaseAngle), 0.12, cos(phaseAngle)));
        float lit = smoothstep(-0.08, 0.14, dot(nrm, lightDir));
        float crater = 0.9 + 0.1 * fbm(mp * 3.8 + 4.2);
        vec3 moonCol = mix(vec3(0.10, 0.14, 0.19), vec3(0.96, 0.93, 0.84) * crater, lit);
        float edge = smoothstep(1.0, 0.92, md);
        col = mix(col, moonCol, edge * nightFactor * (1.0 - uClouds * 0.65));
      }
    }

    // ── Volumetric Layered FBM Clouds Driven by Real Cloud Cover & Wind ──
    float skyH = clamp((skyUv.y - horizonY) / (1.0 - horizonY), 0.0, 1.0);
    if (uClouds > 0.04) {
      vec2 cloudUv = vec2(skyUv.x * aspect * 1.9, skyH * 2.8);
      cloudUv.x -= uTime * 0.032 * uWindSpeed * (uWindSlant >= 0.0 ? 1.0 : -1.0);
      cloudUv += parallax * 1.1;

      float c1 = fbm(cloudUv * 1.45 + vec2(0.0, uTime * 0.008));
      float c2 = fbm(cloudUv * 2.9 - vec2(uTime * 0.018 * uWindSpeed, 2.3));
      float cloudField = c1 * 0.68 + c2 * 0.32;

      float threshold = mix(0.74, 0.28, uClouds);
      float density = smoothstep(threshold, threshold + 0.26, cloudField) * smoothstep(0.02, 0.24, skyH);

      vec3 cloudLit = mix(vec3(0.24, 0.33, 0.42), vec3(0.95, 0.93, 0.89), smoothstep(-0.1, 0.35, uSolarElev));
      vec3 cloudShadow = mix(vec3(0.06, 0.11, 0.16), vec3(0.45, 0.56, 0.64), smoothstep(-0.1, 0.35, uSolarElev));
      vec3 cloudCol = mix(cloudShadow, cloudLit, smoothstep(0.35, 0.78, c2));

      // Subtle brass/amber twilight rim on cloud bellies
      float twi = exp(-pow((uSolarElev - 0.01) / 0.18, 2.0));
      cloudCol = mix(cloudCol, vec3(0.92, 0.63, 0.44), twi * smoothstep(0.4, 0.8, c2) * 0.5);

      col = mix(col, cloudCol, density * (0.45 + 0.5 * uClouds));
    }

    // ── Fontaine Basin Reflection Tint & Caustic Shimmer ──
    if (isWater) {
      float depth = (horizonY - uv.y) / horizonY;
      vec3 basinTint = mix(vec3(0.05, 0.14, 0.21), uElementTint * 0.48, 0.45);
      col = mix(col * 0.78, basinTint, 0.35 + depth * 0.32);

      // Specular shimmer column on water
      float specX = mix(sunPos.x, moonPos.x, nightFactor);
      float specCol = exp(-abs((uv.x - 0.5) * aspect - specX) * 6.5) * (0.16 + 0.22 * noise(vec2(uv.x * 24.0, uv.y * 80.0 - uTime * 3.0)));
      col += mix(vec3(0.96, 0.9, 0.76), vec3(0.74, 0.90, 0.98), nightFactor) * specCol * (1.0 - uClouds * 0.55);

      // Raindrop rings
      col += vec3(0.84, 0.94, 0.98) * rippleMask;

      // Crisp engraved waterline gleam
      float waterline = smoothstep(0.014, 0.0, abs(uv.y - horizonY));
      col += mix(vec3(0.88, 0.84, 0.74), vec3(0.62, 0.85, 0.94), 0.5) * waterline * 0.35;
    }

    // ── Atmospheric Mist / Visibility Haze ──
    float mistBand = exp(-abs(uv.y - horizonY) * 7.5) * (0.18 + uFog * 0.65);
    vec3 mistCol = mix(vec3(0.14, 0.22, 0.28), vec3(0.85, 0.87, 0.86), smoothstep(-0.12, 0.25, uSolarElev));
    col = mix(col, mistCol, clamp(mistBand, 0.0, 0.68));

    // ── Layered GPU Rain Streaks (Fontaine / Hydro Signature) ──
    if (uRain > 0.02) {
      float slant = uWindSlant * 0.28;
      float r1 = rainLayer(vec2(uv.x * aspect, uv.y), 24.0, 2.35 * uWindSpeed, slant, uTime);
      float r2 = rainLayer(vec2(uv.x * aspect + 0.37, uv.y), 44.0, 3.15 * uWindSpeed, slant * 1.15, uTime + 4.1);
      float r3 = rainLayer(vec2(uv.x * aspect + 0.71, uv.y), 68.0, 1.85 * uWindSpeed, slant * 0.85, uTime + 9.2);
      float rainAlpha = (r1 * 0.55 + r2 * 0.38 + r3 * 0.22) * uRain;
      vec3 rainCol = mix(vec3(0.72, 0.88, 0.96), vec3(0.96, 0.97, 0.95), smoothstep(-0.1, 0.4, uSolarElev));
      col += rainCol * rainAlpha * 0.58;
    }

    // ── Gentle Snowfall (when real city is freezing/snowy) ──
    if (uSnow > 0.02) {
      float s1 = snowLayer(vec2(uv.x * aspect, uv.y), 14.0, uTime);
      float s2 = snowLayer(vec2(uv.x * aspect + 0.5, uv.y), 26.0, uTime * 0.72 + 3.0);
      col += vec3(0.95, 0.97, 1.0) * (s1 * 0.7 + s2 * 0.45) * uSnow;
    }

    // ── Subtle Vignette + Anti-Banding Dither ──
    float vig = smoothstep(1.18, 0.32, length((uv - 0.5) * vec2(1.12, 1.0)));
    col *= mix(0.76, 1.0, vig);
    col += (hash12(gl_FragCoord.xy + fract(uTime)) - 0.5) / 255.0;

    gl_FragColor = vec4(col, 1.0);
  }
`;

/**
 * Reusable WebGL Atmospheric Sky Window with automatic 2D Canvas fallback
 * for low-power GPUs or prefers-reduced-motion.
 */
export const SkyWindowCanvas: React.FC<SkySceneProps> = (props) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const propsRef = useRef(props);
  propsRef.current = props;
  const [fallback2D, setFallback2D] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      setFallback2D(true);
      return;
    }

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: false,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setFallback2D(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    const initTint = ELEMENT_TINTS[propsRef.current.element];
    const uniforms = {
      uTime: { value: 0 },
      uResolution: { value: new THREE.Vector2(el.clientWidth || 800, el.clientHeight || 500) },
      uSolarElev: { value: propsRef.current.solarElevation },
      uClouds: { value: propsRef.current.cloudCover },
      uRain: { value: propsRef.current.rainIntensity },
      uSnow: { value: propsRef.current.snowIntensity },
      uWindSlant: { value: propsRef.current.windSlant },
      uWindSpeed: { value: propsRef.current.windSpeedFactor },
      uFog: { value: propsRef.current.fogDensity },
      uMoonPhase: { value: propsRef.current.moonPhase },
      uElementTint: { value: new THREE.Vector3(initTint[0], initTint[1], initTint[2]) },
      uPointer: { value: new THREE.Vector2(0, 0) },
    };

    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      uniforms,
      depthWrite: false,
      depthTest: false,
    });

    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    scene.add(mesh);

    const resize = () => {
      if (!renderer || !el) return;
      const w = Math.max(1, el.clientWidth);
      const h = Math.max(1, el.clientHeight);
      renderer.setSize(w, h, false);
      uniforms.uResolution.value.set(w, h);
    };

    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();

    let rafId = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const p = propsRef.current;
      const targetTint = ELEMENT_TINTS[p.element];

      uniforms.uTime.value = (now - start) * 0.001;
      uniforms.uSolarElev.value += (p.solarElevation - uniforms.uSolarElev.value) * 0.06;
      uniforms.uClouds.value += (p.cloudCover - uniforms.uClouds.value) * 0.06;
      uniforms.uRain.value += (p.rainIntensity - uniforms.uRain.value) * 0.08;
      uniforms.uSnow.value += (p.snowIntensity - uniforms.uSnow.value) * 0.08;
      uniforms.uWindSlant.value += (p.windSlant - uniforms.uWindSlant.value) * 0.06;
      uniforms.uWindSpeed.value += (p.windSpeedFactor - uniforms.uWindSpeed.value) * 0.06;
      uniforms.uFog.value += (p.fogDensity - uniforms.uFog.value) * 0.06;
      uniforms.uMoonPhase.value = p.moonPhase;
      uniforms.uElementTint.value.lerp(
        new THREE.Vector3(targetTint[0], targetTint[1], targetTint[2]),
        0.06
      );
      uniforms.uPointer.value.x += ((p.pointerX ?? 0) - uniforms.uPointer.value.x) * 0.08;
      uniforms.uPointer.value.y += ((p.pointerY ?? 0) - uniforms.uPointer.value.y) * 0.08;

      renderer!.render(scene, camera);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      material.dispose();
      mesh.geometry.dispose();
      renderer?.dispose();
    };
  }, []);

  if (fallback2D) {
    const isNight = props.solarElevation < -0.05;
    const bg = isNight
      ? 'linear-gradient(180deg, #09131b 0%, #142a3a 66%, #0b1b26 100%)'
      : 'linear-gradient(180deg, #1b5c7d 0%, #5c99b4 54%, #c6d4d8 74%, #183d52 100%)';
    return (
      <div
        className="sky-stage__canvas-wrap"
        style={{ background: bg }}
        aria-hidden="true"
      />
    );
  }

  return <div ref={containerRef} className="sky-stage__canvas-wrap" aria-hidden="true" />;
};
