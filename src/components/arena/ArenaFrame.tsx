import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useFitsScreen } from "../../hooks/useFitsScreen";
import { useFitToScreen } from "../../hooks/useFitToScreen";
import { ARENA_ASPECT, FLOOR_LEFT_FROM_RIGHT, FLOOR_RIGHT, FLOOR_SIDE, FLOOR_TOP, sideColumnHeight } from "../../lib/arenaView";
import { StickyBar } from "../StickyBar";

/** The widest an arena gets, in pixels. The app's choice: wider only adds scrolling. */
const ARENA_MAX = 720;
/** The smallest an arena gets, in pixels, however little room the screen has. On a phone this is
    more than the column, so the arena fills the width there. The app's choice. */
const ARENA_MIN = 360;
/** The room left at the bottom of the screen under an arena, in pixels: the page's bottom padding
    (py-6 on every page), so an arena at the end of the page does not make it scroll. */
const SCREEN_MARGIN = 24;
/** Below lg, the room in pixels that the prompt bar and the arena, stuck together at the top of the
    screen, leave under them for what scrolls up behind them (the bar, the list, the mechanic). With
    less room, only the prompt bar sticks. The app's choice: about five lines of text. */
const UNDER_ROOM = 120;

export interface ArenaFrameProps {
  children: ReactNode;
  /** Room to keep under the arena, in pixels, for what comes below it: the run's bar, or what
      `under` holds. */
  below?: number;
  /** What sits directly under the floor, as wide as the floor. Count its height in `below`. */
  under?: ReactNode;
  /** What sits directly over the picture, as wide as the floor. */
  over?: ReactNode;
  /** The prompt bar, over `over`, as wide as the floor. Below lg it sticks to the top of the screen
      until the frame has scrolled past, with `over` and the arena under it when they fit the screen
      (UNDER_ROOM), so the question and the whole arena stay in view while what is under them scrolls. */
  bar?: ReactNode;
  /** The arena fills its column, up to ARENA_MAX, however tall the screen is: the page scrolls to
      it, as on a phone. */
  fill?: boolean;
  /** A column drawn directly against the floor's right edge and as tall as the floor, so it reads as
      part of the arena. It gives itself a width; keep that much room to the right of the frame. */
  beside?: ReactNode;
  /** The same on the left: a column directly against the floor's left edge. Keep room for it on the
      left of the frame. */
  before?: ReactNode;
  /** The `before` and `beside` columns run on below the floor, down to the bottom of the screen,
      when the screen is taller than the arena. They are never shorter than the floor. */
  tallSides?: boolean;
  className?: string;
}

/** The size of every arena you play on, on Learn, Practice, Watch and Challenge: as large as its column,
    but never taller than the room from its top down to the bottom of the screen, so the whole
    arena is in view, and never wider than ARENA_MAX. On a short screen it keeps at least
    ARENA_MIN, so on a phone it fills the width; with `fill` it fills its column, and the page
    scrolls. Things drawn over the arena (the 3-2-1, a result) can sit in it with absolute
    positions. What sits against the floor (`over`, `under`, `before`, `beside`) lines up with
    the floor's edges in the picture, not with the picture's room for the compass. */
export function ArenaFrame({
  children,
  below = 0,
  over,
  bar,
  under,
  beside,
  before,
  fill = false,
  tallSides = false,
  className,
}: ArenaFrameProps) {
  const [ref, height] = useFitToScreen<HTMLDivElement>(below + SCREEN_MARGIN);
  const sideHeight = sideColumnHeight(tallSides ? height : undefined);
  const [blockRef, blockFits] = useFitsScreen<HTMLDivElement>(UNDER_ROOM);
  const overBox = over && <div style={{ marginInline: FLOOR_SIDE }}>{over}</div>;
  const picture = (
    <div className="relative">
      {children}
      {/* The side columns are placed by the floor's edges in the picture, as shares of the frame,
          so they fit at any size. */}
      {before && (
        <div
          className="absolute flex justify-end"
          style={{ right: `calc(${FLOOR_LEFT_FROM_RIGHT} + 0.5rem)`, top: FLOOR_TOP, height: sideHeight }}
        >
          {before}
        </div>
      )}
      {beside && (
        <div className="absolute flex" style={{ left: `calc(${FLOOR_RIGHT} + 0.5rem)`, top: FLOOR_TOP, height: sideHeight }}>
          {beside}
        </div>
      )}
    </div>
  );
  return (
    <div
      ref={ref}
      className={cn("relative mx-auto w-full", className)}
      style={{
        maxWidth: fill || height === undefined ? ARENA_MAX : Math.max(ARENA_MIN, Math.min(ARENA_MAX, height * ARENA_ASPECT)),
        // Tall side columns hang below the picture; the frame keeps their room, so what comes
        // after it on the page (the footer) starts below them.
        minHeight: tallSides ? height : undefined,
      }}
    >
      {bar ? (
        // Below lg the prompt bar sticks to the top of the screen, and the arena sticks under it when
        // both fit the screen with room to spare: the arena never slides under the bar, and what is
        // under the arena scrolls up behind them. When they do not fit (a phone on its side), only
        // the bar sticks, so the whole arena can still be scrolled into view.
        <StickyBar ref={blockRef} stick={blockFits}>
          <StickyBar stick={!blockFits} className="mb-1" style={{ marginInline: FLOOR_SIDE }}>
            {bar}
          </StickyBar>
          {overBox}
          {picture}
        </StickyBar>
      ) : (
        <>
          {overBox}
          {picture}
        </>
      )}
      {under && <div style={{ marginInline: FLOOR_SIDE, marginTop: `calc(0.5rem - ${FLOOR_SIDE})` }}>{under}</div>}
    </div>
  );
}
