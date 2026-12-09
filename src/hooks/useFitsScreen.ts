import { type RefObject, useLayoutEffect, useRef, useState } from "react";

/** True while the element is no taller than the screen, less `room` pixels kept free under it.
    Give the ref to the element. It is measured again when the element or the window changes size. */
export function useFitsScreen<T extends HTMLElement>(room = 0): [RefObject<T | null>, boolean] {
  const ref = useRef<T>(null);
  const [fits, setFits] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    function measure(): void {
      if (el) setFits(el.offsetHeight <= window.innerHeight - room);
    }
    measure();
    // A ResizeObserver calls back when the element's own size changes, here when the
    // web fonts load or the column gets wider. The window's resize event covers the screen's height.
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [room]);
  return [ref, fits];
}
