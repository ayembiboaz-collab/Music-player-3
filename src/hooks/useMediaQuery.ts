import { useSyncExternalStore } from 'react';

/**
 * Subscribe to a CSS media query without an effect-driven extra render.
 * `useSyncExternalStore` keeps the value correct on the very first paint.
 */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      if (typeof window === 'undefined' || !window.matchMedia) return () => {};
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    () => {
      if (typeof window === 'undefined' || !window.matchMedia) return false;
      return window.matchMedia(query).matches;
    },
    () => false,
  );
}

export const usePrefersDark = () => useMediaQuery('(prefers-color-scheme: dark)');
