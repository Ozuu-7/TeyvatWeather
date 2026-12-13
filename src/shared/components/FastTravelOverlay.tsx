import React, { useEffect, useRef } from 'react';
import { useAlmanacStore } from '@/modules/almanac/state/useAlmanacStore';
import { FourPointStar } from './AlmanacArt';

/**
 * Signature Effect #3: Hyperspace-style "Fast Travel" Tunnel
 * Used EXCLUSIVELY when teleporting to a new city from Wayfinder.
 * Automatically skipped when prefers-reduced-motion is enabled.
 */
export const FastTravelOverlay: React.FC = () => {
  const target = useAlmanacStore((s) => s.fastTravelCity);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!target) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
    };
    resize();

    const stars = Array.from({ length: 130 }, (_, i) => ({
      angle: (i / 130) * Math.PI * 2 + (i % 7) * 0.13,
      dist: 0.04 + ((i * 37) % 100) / 140,
      speed: 0.65 + ((i * 19) % 100) / 85,
      gold: i % 3 === 0,
    }));

    let raf = 0;
    const start = performance.now();

    const draw = (now: number) => {
      const t = Math.min(1, (now - start) / 760);
      const w = canvas.width;
      const h = canvas.height;
      const cx = w * 0.5;
      const cy = h * 0.5;
      const maxR = Math.hypot(cx, cy);

      ctx.fillStyle = `rgba(11, 13, 18, ${0.32 + t * 0.25})`;
      ctx.fillRect(0, 0, w, h);

      const accel = 1 + t * t * 3.8;
      for (const s of stars) {
        const r1 = ((s.dist + t * s.speed * 0.9) % 1.15) * maxR;
        const r2 = Math.min(maxR * 1.2, r1 + (28 + t * 140) * accel * dpr * 0.45);
        const x1 = cx + Math.cos(s.angle) * r1;
        const y1 = cy + Math.sin(s.angle) * r1;
        const x2 = cx + Math.cos(s.angle) * r2;
        const y2 = cy + Math.sin(s.angle) * r2;

        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.strokeStyle = s.gold ? 'rgba(232, 194, 114, 0.85)' : 'rgba(235, 244, 255, 0.78)';
        ctx.lineWidth = (s.gold ? 1.8 : 1.2) * dpr;
        ctx.stroke();
      }

      // Central golden-white arrival bloom near peak
      const flash = Math.sin(t * Math.PI);
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, maxR * 0.36 * flash + 10);
      grad.addColorStop(0, `rgba(255, 246, 224, ${0.55 * flash})`);
      grad.addColorStop(0.5, `rgba(196, 155, 78, ${0.22 * flash})`);
      grad.addColorStop(1, 'rgba(11, 13, 18, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [target]);

  if (!target) return null;

  return (
    <div className="fast-travel-overlay" role="status" aria-live="polite">
      <canvas ref={canvasRef} className="fast-travel-overlay__canvas" aria-hidden="true" />
      <div className="fast-travel-overlay__card">
        <FourPointStar size={20} />
        <span className="mono-micro" style={{ color: '#e8c272' }}>
          WAYPOINT FAST TRAVEL · {target.element.toUpperCase()}
        </span>
        <strong className="fast-travel-overlay__city">
          {target.name}, {target.country}
        </strong>
      </div>
    </div>
  );
};
