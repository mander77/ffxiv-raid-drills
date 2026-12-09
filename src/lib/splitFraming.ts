import type { ArenaSizes, Point } from "../types";
import { round2 } from "./geometry";

/** How an arena picture frames its floor: moved `x` and `y` arena units, drawn `s` times its
    size. The square arena is not moved; the Arena Split frames your platform or the whole split. */
export interface SplitFraming {
  x: number;
  y: number;
  s: number;
}

/** The square arena: not moved, at its own size. */
export const SQUARE_FRAMING: SplitFraming = { x: 0, y: 0, s: 1 };

export const sameFraming = (a: SplitFraming, b: SplitFraming): boolean => a.x === b.x && a.y === b.y && a.s === b.s;

/** A frame as a CSS transform. Every frame lists the same functions, so the browser can slide
    from one to the other. */
export const framingTransform = ({ x, y, s }: SplitFraming): string => `translate(${x}px, ${y}px) scale(${s})`;

/** How long the arena takes to move to a new frame on the fight clock, in seconds of fight time:
    into the Arena Split, from one framing to the next, and back out when the platforms join.
    The app's choice, not a fight time: long enough to follow where the picture goes, short
    enough that your platform is framed before the first Arena Split question. */
export const SPLIT_EASE = 0.75;

/** A jump of the fight clock larger than this, in seconds, between two frames is a seek, not
    the clock running, even at 2x on a slow frame. The app's choice. */
export const SEEK_GAP = 0.5;

/** Slow at the start and the end, fast in the middle (a cubic ease-in-out), for p from 0 to 1. */
const easeInOut = (p: number): number => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2);

/** The frame `p` of the way from `a` to `b` (p from 0 to 1, eased). */
export function framingBetween(a: SplitFraming, b: SplitFraming, p: number): SplitFraming {
  const e = easeInOut(Math.min(1, Math.max(0, p)));
  const mix = (u: number, v: number): number => Math.round((u + (v - u) * e) * 100) / 100;
  return { x: mix(a.x, b.x), y: mix(a.y, b.y), s: mix(a.s, b.s) };
}

/** Moves an arena picture to a new frame over SPLIT_EASE seconds of the fight clock, so it pauses
    with the clock and runs faster at 2x. It lands on the new frame at once when the clock jumps
    (a seek), when the clock stands still (paused), on its first frame (an address with a time),
    and when the player asks for less motion. The fight screen keeps one for the whole fight, so
    it keeps easing when a new mechanic draws a new arena. */
export class SplitEase {
  private from: SplitFraming = SQUARE_FRAMING;
  private to: SplitFraming | null = null;
  /** When the move started, on the fight clock. */
  private start = 0;
  /** The fight clock at the last frame. */
  private last = 0;

  // TS note: `get` makes a getter: `ease.shown` reads like a field but runs the code, like a C#
  // read-only property.
  /** The frame shown at the last frame, or null before the first. */
  get shown(): SplitFraming | null {
    return this.to && framingBetween(this.from, this.to, (this.last - this.start) / SPLIT_EASE);
  }

  /** The frame to show at fight time `t`, moving toward `target`. */
  at(target: SplitFraming, t: number, lessMotion: boolean): SplitFraming {
    const step = t - this.last;
    const seek = step < 0 || step > SEEK_GAP;
    const was = this.shown;
    const changed = this.to === null || !sameFraming(target, this.to);
    // Paused (the clock stands still), a move holds where it is; a new frame lands at once.
    if (!was || lessMotion || seek || (changed && step === 0)) {
      // Land: no move from where the picture was.
      this.from = target;
      this.to = target;
    } else if (changed) {
      // A new frame: move there from where the picture is now.
      this.from = was;
      this.to = target;
      this.start = this.last;
    }
    this.last = t;
    return this.shown ?? target;
  }
}

// TS note: NonNullable drops undefined from a type: the split sizes, when the arena has them.
export type SplitSizes = NonNullable<ArenaSizes["split"]>;

/** How far past a portal a split arena's picture reaches: a portal's thickness (2.2 units each
    way), with a little room. The app's choice. */
const PORTAL_ROOM = 3;
/** How far in from the picture's edge your spots must stay for a framed platform: a mark and
    its glow, with a little room. The app's choice. */
const MARK_ROOM = 5;

/** What a split arena's picture shows: one platform ("west" or "east"), framed at the square
    arena's size, or the whole split, drawn smaller to fit. */
export type SplitView = "west" | "east" | "whole";

/** How far the split arena reaches out from its center, each way: a platform, its portals and
    their room. */
const reachOf = ({ halfWidth, portalOut }: SplitSizes): number => halfWidth + portalOut + PORTAL_ROOM;

/** The west and east edges of what a framed platform's picture shows at the square arena's size,
    in arena units: from the platform's outer portals, across the gap and the boss, toward the
    other platform. Zoomed out, it shows more of the other side, never less. */
function framedX(split: SplitSizes, side: "west" | "east"): readonly [number, number] {
  const reach = reachOf(split);
  return side === "west" ? [50 - reach, 50 - reach + 100] : [50 + reach - 100, 50 + reach];
}

/** The scale of a framed platform: the square arena's size, or smaller so that portals
    `pastEnds` past the north or south wall fit the floor's height too. */
function framedScale(pastEnds: number): number {
  return pastEnds > 0 ? Math.min(1, round2(50 / (50 + pastEnds + PORTAL_ROOM))) : 1;
}

/** What a split arena's picture frames, given the spots that must stay in view (yours: where you
    stand, your last click, the spot shown): the platform they are on, when one framed platform
    holds them all, or else the whole split. No spots, the whole split. */
export function splitViewOf(keep: readonly Point[], split: SplitSizes | undefined): SplitView {
  if (!split || keep.length === 0) return "whole";
  const fits = (side: "west" | "east"): boolean => {
    const [x0, x1] = framedX(split, side);
    return keep.every(([x]) => x >= x0 + MARK_ROOM && x <= x1 - MARK_ROOM);
  };
  const west = fits("west");
  const east = fits("east");
  // Near the boss both framings hold the spots: the side they lean to wins.
  if (west && east) return keep.reduce((sum, [x]) => sum + x, 0) / keep.length <= 50 ? "west" : "east";
  return west ? "west" : east ? "east" : "whole";
}

/** How the split arena is framed. Everything shown fits the square floor's 0 to 100, as the
    picture is clipped there: what sits beside the floor (Practice's panel and list, the fight clock's
    casts) lines up with that square, and covers the picture's room outside it. The whole split
    is wider than the square arena (its platforms reach past 0 and 100, and its portals further),
    so it is drawn smaller about the arena's center. A framed platform keeps the square arena's
    size and slides sideways, so its outer portals' room meets the floor's outer edge; with
    portals past its north or south wall (`pastEnds`), it is drawn smaller about the arena's
    middle row too, so they fit. Either way every piece is drawn at one scale, so each size stays
    true to the others. */
export function splitFramingOf(split: SplitSizes, view: SplitView, pastEnds: number): SplitFraming {
  const reach = reachOf(split);
  if (view === "whole") {
    const s = round2(50 / reach);
    const t = round2(50 * (1 - s));
    return { x: t, y: t, s };
  }
  const s = framedScale(pastEnds);
  // The outer edge (50 - reach for the west, 50 + reach for the east) lands on 0 or on 100.
  const x = round2(view === "west" ? s * (reach - 50) : 100 - s * (50 + reach));
  const y = round2(50 * (1 - s));
  return { x, y, s };
}

/** The arena's x range that a framing shows, in arena units: the picture is clipped to the
    floor's width, 0 to 100. */
export const shownX = ({ x, s }: SplitFraming): readonly [number, number] => [round2((0 - x) / s), round2((100 - x) / s)];

/** How far in from the picture's edge a portal's edge mark stands: half a portal's width (2.2
    units), with a little room. The app's choice. */
const EDGE_IN = 3;

/** Where your tether leaves the picture, when its portal is off it, and which half of the arena
    the portal is in. */
export interface PortalEdge {
  at: Point;
  half: "north" | "south";
}

/** The half of the arena a portal is in. */
export const portalHalf = ([, y]: Point): PortalEdge["half"] => (y < 50 ? "north" : "south");

/** The edge mark of a tether from `portal` to `to`, when the picture shows only `shown` of the
    arena's width: just inside the edge, on the tether's line. Null when the portal is in view, or
    when the tether does not cross the edge (its player is off the picture too). */
export function portalEdgeOf(portal: Point, to: Point, shown: readonly [number, number]): PortalEdge | null {
  const [x0, x1] = shown;
  const [px, py] = portal;
  if (px >= x0 && px <= x1) return null;
  const edge = px < x0 ? x0 + EDGE_IN : x1 - EDGE_IN;
  // The player must be inside the mark, so the tether crosses it on its way to the portal.
  if ((px < x0 && to[0] <= edge) || (px > x1 && to[0] >= edge)) return null;
  const k = (edge - to[0]) / (px - to[0]);
  return { at: [round2(edge), round2(to[1] + (py - to[1]) * k)], half: portalHalf(portal) };
}
