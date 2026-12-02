import { useCallback, useRef } from 'react';

interface LongPressOptions {
  onLongPress: () => void;
  delay?: number;
  /** Movement that cancels the press, in px. */
  tolerance?: number;
}

/**
 * Touch + mouse long press. Used to open the context menu on phones, where
 * right-click does not exist. A short movement or a scroll cancels it so the
 * gesture never fights with scrolling.
 */
export function useLongPress({ onLongPress, delay = 500, tolerance = 10 }: LongPressOptions) {
  const timer = useRef<number | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const fired = useRef(false);

  const clear = useCallback(() => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
    start.current = null;
  }, []);

  const onPointerDown = useCallback(
    (event: React.PointerEvent) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      fired.current = false;
      start.current = { x: event.clientX, y: event.clientY };
      timer.current = window.setTimeout(() => {
        fired.current = true;
        onLongPress();
      }, delay);
    },
    [delay, onLongPress],
  );

  const onPointerMove = useCallback(
    (event: React.PointerEvent) => {
      if (!start.current) return;
      const dx = event.clientX - start.current.x;
      const dy = event.clientY - start.current.y;
      if (Math.hypot(dx, dy) > tolerance) clear();
    },
    [clear, tolerance],
  );

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: clear,
    onPointerLeave: clear,
    onPointerCancel: clear,
    onContextMenu: (event: React.MouseEvent) => {
      // Long press already surfaced a menu; avoid a duplicate native one.
      if (fired.current) event.preventDefault();
    },
    didLongPress: () => fired.current,
  };
}
