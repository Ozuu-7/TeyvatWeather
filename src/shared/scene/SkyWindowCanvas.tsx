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
  hydro: [0.22, 0.68, 0.88],
  electro: [0.68, 0.44, 0.94],
  cryo: [0.74, 0.92, 1.0],
  pyro: [0.98, 0.52, 0.26],
  anemo: [0.42, 0.86, 0.76],
  dendro: [0.56, 0.86, 0.46],
  geo: [0.94, 0.74, 0.36],
};

const VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

/**
 * Transparent Atmospheric Weather Layer (Three.js GLSL)
 * Renders live rain streaks, snowfall, drifting atmospheric mist,
 * twinkling night stars, procedural moon disc, and elemental motes
 * cleanly OVER the nation landscape photograph.
 */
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
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = rot * p * 2.02 + vec2(17.1, 31.7);
      a *= 0.5;
    }
    return v;
  }

  float rainLayer(vec2 uv, float scale, float speed, float slant, float t) {
    vec2 p = uv;
    p.x += p.y * slant;
    p *= vec2(scale, scale * 0.15);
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
    return smoothstep(0.11, 0.02, d) * step(0.55, rnd);
  }

  float moteLayer(vec2 uv, float scale, float t) {
    vec2 p = uv * scale;
    p.y -= t * 0.14;
    p.x -= t * 0.12 * uWindSpeed;
    vec2 id = floor(p);
    vec2 gv = fract(p) - 0.5;
    float rnd = hash12(id);
    vec2 offs = vec2(sin(t * 0.7 + rnd * 20.0), cos(t * 0.6 + rnd * 15.0)) * 0.25;
    float d = length(gv - offs);
    float pulse = 0.5 + 0.5 * sin(t * 1.8 + rnd * 40.0);
    return smoothstep(0.09, 0.01, d) * step(0.74, rnd) * pulse;
  }

  void main() {
    vec2 uv = vUv;
    float aspect = uResolution.x / max(1.0, uResolution.y);
    vec2 pUv = vec2((uv.x - 0.5) * aspect, uv.y);
    vec2 parallax = uPointer * 0.015;

    vec3 outCol = vec3(0.0);
    float outAlpha = 0.0;

    float nightFactor = smoothstep(0.08, -0.18, uSolarElev);

    // 1. Subtle Twinkling Upper-Sky Stars + Procedural Moon Disc at Night
    if (nightFactor > 0.08) {
      float upperMask = smoothstep(0.38, 0.85, uv.y);
      vec2 starGrid = floor((pUv + parallax * 0.3) * 110.0);
      vec2 starLocal = fract((pUv + parallax * 0.3) * 110.0) - 0.5;
      float sr = hash12(starGrid);
      if (sr > 0.985) {
        float twinkle = 0.55 + 0.45 * sin(uTime * (1.4 + sr * 3.8) + sr * 70.0);
        float sDot = smoothstep(0.18, 0.02, length(starLocal));
        float sa = sDot * twinkle * nightFactor * upperMask * (1.0 - uClouds * 0.75) * 0.85;
        outCol += vec3(0.96, 0.94, 0.88) * sa;
        outAlpha = max(outAlpha, sa);
      }

      // Moon disc positioned inside upper-right drafting reticle
      vec2 moonCenter = vec2(0.24 * aspect + parallax.x, 0.68 + parallax.y * 0.6);
      vec2 mp = (pUv - moonCenter) / 0.068;
      float md = length(mp);
      float moonGlow = exp(-length(pUv - moonCenter) * 6.0) * nightFactor * (1.0 - uClouds * 0.45) * 0.38;
      outCol += vec3(0.78, 0.88, 0.98) * moonGlow;
      outAlpha = max(outAlpha, moonGlow);

      if (md < 1.0) {
        float z = sqrt(max(0.0, 1.0 - md * md));
        vec3 nrm = vec3(mp.x, mp.y, z);
        float phaseAngle = (uMoonPhase - 0.5) * 6.2831853;
        vec3 lightDir = normalize(vec3(sin(phaseAngle), 0.12, cos(phaseAngle)));
        float lit = smoothstep(-0.08, 0.14, dot(nrm, lightDir));
        float crater = 0.9 + 0.1 * fbm(mp * 3.6 + 2.4);
        vec3 moonCol = mix(vec3(0.12, 0.16, 0.22), vec3(0.97, 0.94, 0.86) * crater, lit);
        float edge = smoothstep(1.0, 0.9, md) * nightFactor * (1.0 - uClouds * 0.55);
        outCol = mix(outCol, moonCol, edge);
        outAlpha = max(outAlpha, edge * 0.92);
      }
    }

    // 2. Soft Drifting Cloud / Atmospheric Mist Veils (driven by real cloudCover & visibility)
    if (uClouds > 0.15 || uFog > 0.15) {
      vec2 mUv = vec2(uv.x * aspect * 1.8 - uTime * 0.025 * uWindSpeed, uv.y * 2.2) + parallax;
      float mistNoise = fbm(mUv * 1.7);
      float topCloud = smoothstep(0.48, 0.95, uv.y) * uClouds * 0.34;
      float lowFog = smoothstep(0.55, 0.05, uv.y) * uFog * 0.38;
      float veilAlpha = clamp((topCloud + lowFog) * smoothstep(0.32, 0.78, mistNoise), 0.0, 0.52);
      vec3 veilCol = mix(vec3(0.14, 0.2, 0.28), vec3(0.92, 0.92, 0.9), smoothstep(-0.15, 0.3, uSolarElev));
      outCol = mix(outCol, veilCol, veilAlpha);
      outAlpha = clamp(outAlpha + veilAlpha, 0.0, 0.85);
    }

    // 3. Soft Drifting Elemental Atmospheric Motes (gentle, cohesive, never noisy)
    float m1 = moteLayer(vec2(uv.x * aspect, uv.y), 9.0, uTime);
    float m2 = moteLayer(vec2(uv.x * aspect + 0.41, uv.y + 0.23), 15.0, uTime * 0.75 + 2.5);
    float moteAlpha = (m1 * 0.55 + m2 * 0.35) * 0.55;
    outCol += mix(vec3(1.0, 0.96, 0.88), uElementTint, 0.62) * moteAlpha;
    outAlpha = clamp(outAlpha + moteAlpha, 0.0, 0.95);

    // 4. Layered GPU Rain Streaks (scales directly with real precipitation)
    if (uRain > 0.02) {
      float slant = uWindSlant * 0.28;
      float r1 = rainLayer(vec2(uv.x * aspect, uv.y), 24.0, 2.35 * uWindSpeed, slant, uTime);
      float r2 = rainLayer(vec2(uv.x * aspect + 0.37, uv.y), 44.0, 3.15 * uWindSpeed, slant * 1.15, uTime + 4.1);
      float rainAlpha = clamp((r1 * 0.6 + r2 * 0.4) * uRain * 0.75, 0.0, 0.85);
      vec3 rainCol = mix(vec3(0.78, 0.9, 0.98), vec3(0.96, 0.97, 0.98), smoothstep(-0.1, 0.4, uSolarElev));
      outCol += rainCol * rainAlpha;
      outAlpha = clamp(outAlpha + rainAlpha, 0.0, 0.95);
    }

    // 5. Gentle Snowfall (scales directly with real snowfall)
    if (uSnow > 0.02) {
      float s1 = snowLayer(vec2(uv.x * aspect, uv.y), 14.0, uTime);
      float s2 = snowLayer(vec2(uv.x * aspect + 0.5, uv.y), 26.0, uTime * 0.72 + 3.0);
      float snowAlpha = clamp((s1 * 0.75 + s2 * 0.48) * uSnow, 0.0, 0.9);
      outCol += vec3(0.96, 0.98, 1.0) * snowAlpha;
      outAlpha = clamp(outAlpha + snowAlpha, 0.0, 0.95);
    }

    gl_FragColor = vec4(outCol, outAlpha);
  }
`;

/**
 * Reusable Transparent WebGL Atmospheric Weather Layer with automatic
 * reduced-motion / low-power fallback.
 */
export const SkyWindowCanvas: React.FC<SkySceneProps> = (props) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const propsRef = useRef(props);
  propsRef.current = props;
  const [disabled, setDisabled] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      setDisabled(true);
      return;
    }

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: false,
        alpha: true,
        premultipliedAlpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setDisabled(true);
      return;
    }

    renderer.setClearColor(0x000000, 0);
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
      transparent: true,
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

  if (disabled) return null;

  return <div ref={containerRef} className="sky-stage__canvas-wrap" aria-hidden="true" />;
};
