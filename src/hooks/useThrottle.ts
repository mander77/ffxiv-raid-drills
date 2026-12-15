import { useCallback, useRef } from "react";
import { useTimeout } from "./useTimeout";

/** Runs a function at most once every `ms`. `throttled(fn)` runs fn at once when the last run was
    `ms` ago or more. Sooner, it keeps fn and runs it when `ms` have passed since the last run; a
    newer fn in that wait takes its place, so the last one always runs. Call it from an event
    handler, like useTimeout, whose timer it uses. */
export function useThrottle(ms: number): (fn: () => void) => void {
  const later = useTimeout();
  /** When fn last ran, in milliseconds (Date.now). */
  const lastRun = useRef(Number.NEGATIVE_INFINITY);
  /** The newest fn that waits for its turn, or null. */
  const waiting = useRef<(() => void) | null>(null);

  return useCallback(
    (fn: () => void) => {
      const wait = lastRun.current + ms - Date.now();
      if (wait <= 0) {
        // A timer that fires late finds nothing to run: this newer fn runs now.
        waiting.current = null;
        lastRun.current = Date.now();
        fn();
        return;
      }
      const timerSet = waiting.current !== null;
      waiting.current = fn;
      if (timerSet) return;
      later(() => {
        const run = waiting.current;
        waiting.current = null;
        if (run === null) return;
        lastRun.current = Date.now();
        run();
      }, wait);
    },
    [later, ms],
  );
}
