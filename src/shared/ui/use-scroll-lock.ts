'use client';

import { useLayoutEffect } from 'react';

let locks = 0;

// All overlays share the same page lock. Only the last one restores the page.
export function useScrollLock(active: boolean) {
  useLayoutEffect(() => {
    if (!active) return;
    const root = document.documentElement;
    if (++locks === 1) {
      const gutter = window.innerWidth - root.clientWidth;
      root.style.setProperty('--page-gutter', gutter + 'px');
      root.setAttribute('data-scroll-locked', '');
    }
    return () => {
      if (--locks === 0) {
        root.removeAttribute('data-scroll-locked');
        root.style.removeProperty('--page-gutter');
      }
    };
  }, [active]);
}
