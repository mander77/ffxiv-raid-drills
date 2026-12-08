import type { ReactNode } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useIsWide } from "../hooks/useIsWide";
import { ArenaFrame } from "./arena/ArenaFrame";

/** Where the list sits: down the right column, as tall as it, or sideways under the arena. Spread
    it into the list's props. */
export type ListPlace = { axis: "y"; className: string } | { axis: "x" };

export interface PlayLayoutProps {
  /** What comes first: a prompt (Practice, the run) or the boss's cast bar (the player). */
  head: ReactNode;
  /** Below lg the head sticks to the top of the screen, as a prompt bar does. */
  stickyHead?: boolean;
  /** The mechanic's text, under the head. On a wide screen it scrolls inside its column. */
  panel?: ReactNode;
  /** The bar over the list. */
  bar: ReactNode;
  /** The list under the bar (the mechanics, or the casts coming up), drawn for its place. */
  list: (place: ListPlace) => ReactNode;
  /** The arena, and what is drawn over it. */
  children: ReactNode;
}

/** The layout of the screens you play on, Practice and the fight clock (the run, Watch), which look the same
    (owner's choice). A wide screen: three columns in the middle of the page, which read as one:
    on the left the head over the panel, then the arena, as large as fits (mx-0: no margins to
    centre it), then the bar over the list. On a tall screen the side columns run on to the bottom
    of the screen. Below lg, one column, never half of each (owner's choice): the head over the
    arena, then the bar, the list, sideways, and the panel under it; the arena keeps its full size,
    and the page scrolls. Nothing over the arena changes height, so it stays still on a phone while
    the panel's text changes. */
export function PlayLayout({ head, stickyHead = false, panel, bar, list, children }: PlayLayoutProps) {
  const wide = useIsWide();
  if (wide)
    return (
      <div className="flex justify-center">
        <ArenaFrame
          before={
            <div className="flex w-80 flex-col gap-3">
              {head}
              {panel !== undefined && <ScrollArea className="min-h-0 flex-1">{panel}</ScrollArea>}
            </div>
          }
          beside={
            <div className="flex w-80 flex-col gap-2">
              {bar}
              {list({ axis: "y", className: "flex-1" })}
            </div>
          }
          tallSides
          className="mx-0 ml-80 mr-80 min-w-0 flex-1"
        >
          {children}
        </ArenaFrame>
      </div>
    );
  return (
    <ArenaFrame
      bar={stickyHead ? head : undefined}
      over={stickyHead ? undefined : <div className="pb-2">{head}</div>}
      under={
        <div className="space-y-2">
          {bar}
          {list({ axis: "x" })}
          {panel !== undefined && <div className="pt-2">{panel}</div>}
        </div>
      }
      fill
    >
      {children}
    </ArenaFrame>
  );
}
