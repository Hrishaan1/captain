import { useEffect } from 'react';

let lockCount = 0;

/** Stop the page behind an overlay from scrolling while the overlay is open. */
export function useBodyLock(active: boolean): void {
  useEffect(() => {
    if (!active) return;
    lockCount += 1;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      lockCount = Math.max(0, lockCount - 1);
      if (lockCount === 0) document.body.style.overflow = previous;
    };
  }, [active]);
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
