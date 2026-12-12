import { useEffect, useRef } from 'react';
import gsap from 'gsap';

/**
 * Shared GSAP Clip-Path Reveal hook (Signature Effect #1).
 * Respects prefers-reduced-motion automatically.
 */
export function useClipReveal<T extends HTMLElement>(deps: unknown[] = []) {
  const ref = useRef<T | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      gsap.set(el, { clipPath: 'inset(0% 0% 0% 0%)', opacity: 1, y: 0 });
      return;
    }
    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        { clipPath: 'inset(0% 0% 100% 0%)', y: 10 },
        {
          clipPath: 'inset(0% 0% 0% 0%)',
          y: 0,
          duration: 0.72,
          ease: 'power3.out',
          clearProps: 'clipPath,transform',
        }
      );
    }, el);
    return () => ctx.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return ref;
}
