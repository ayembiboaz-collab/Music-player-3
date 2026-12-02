import { useEffect, useRef } from 'react';

interface WakeLockSentinelLike {
  released: boolean;
  release: () => Promise<void>;
  addEventListener: (type: 'release', listener: () => void) => void;
}

/**
 * Keeps the screen awake while a viewer is open, when the browser supports the
 * Screen Wake Lock API. Silently does nothing elsewhere (notably older iOS).
 */
export function useWakeLock(enabled: boolean): void {
  const sentinel = useRef<WakeLockSentinelLike | null>(null);

  useEffect(() => {
    let cancelled = false;
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
    };
    if (!enabled || !nav.wakeLock) return;

    const acquire = async () => {
      try {
        const lock = await nav.wakeLock!.request('screen');
        if (cancelled) {
          void lock.release();
          return;
        }
        sentinel.current = lock;
      } catch {
        /* user gesture required, low battery, or unsupported — fail quietly */
      }
    };

    void acquire();

    // The lock is released by the browser when the tab is hidden; re-acquire.
    const onVisible = () => {
      if (document.visibilityState === 'visible' && !sentinel.current?.released) void acquire();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisible);
      void sentinel.current?.release().catch(() => undefined);
      sentinel.current = null;
    };
  }, [enabled]);
}
