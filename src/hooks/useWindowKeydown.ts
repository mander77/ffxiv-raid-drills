import { useEffect, useEffectEvent } from "react";

/** Calls the handler for every key pressed on the page. It always sees the latest props and
    state, and the listener is added once, not again after every draw. */
export function useWindowKeydown(handler: (e: KeyboardEvent) => void): void {
  // TS note: useEffectEvent makes a function that always calls the latest handler, for the
  // listener below.
  const onKey = useEffectEvent(handler);
  // The keys listen on the window, outside React, so an effect adds and removes the listener.
  useEffect(() => {
    const listener = (e: KeyboardEvent): void => onKey(e);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);
}
