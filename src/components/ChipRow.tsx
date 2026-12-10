import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export interface ChipRowProps {
  /** What the row is for, for screen readers: "Go to a Mechanic". */
  label: string;
  /** The chips. Mark the current one with aria-current="true". */
  children: ReactNode;
}

/** A row of chips that scrolls sideways when it does not fit. The current chip scrolls into the
    middle, and each edge with more chips past it fades out. */
export function ChipRow({ label, children }: ChipRowProps) {
  const row = useRef<HTMLDivElement>(null);
  const [fadeLeft, setFadeLeft] = useState(false);
  const [fadeRight, setFadeRight] = useState(false);

  /** Fade each edge that has more chips past it. */
  function updateFades(): void {
    const el = row.current;
    if (!el) return;
    setFadeLeft(el.scrollLeft > 2);
    setFadeRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
  }

  // The chip centred last: the row scrolls to the current chip only when it changes, so a scroll
  // by the player stays.
  const centred = useRef<HTMLElement | null>(null);

  // TS note: useLayoutEffect runs after React puts the elements on the page, before the browser
  // paints them, so code that measures or scrolls goes here. With no list of dependencies it runs
  // after every draw, because any draw can change the current chip.
  useLayoutEffect(() => {
    const el = row.current;
    const on = el?.querySelector<HTMLElement>('[aria-current="true"]') ?? null;
    if (el && on && on !== centred.current && el.scrollWidth > el.clientWidth)
      el.scrollLeft = on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2;
    centred.current = on;
    updateFades();
  });

  // Tailwind's edge masks fade each edge with more past it: transparent at the edge, solid 2rem in.
  // A mask-l gradient runs from the right edge, so "from" is 2rem short of the left edge.
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset would add a border and a legend; a group of links needs neither.
    <div
      ref={row}
      role="group"
      aria-label={label}
      onScroll={updateFades}
      className={cn(
        "flex gap-1.5 overflow-x-auto [scrollbar-width:none]",
        fadeLeft && "mask-l-from-[calc(100%-2rem)]",
        fadeRight && "mask-r-from-[calc(100%-2rem)]",
      )}
    >
      {children}
    </div>
  );
}
