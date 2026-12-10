// Correct areas drawn one ray at a time, so their outlines follow round edges, and the grid search for
// the nearest correct point. Every fight's zones use them.

import type { Point, PolyShape, Step } from "../types";
import { CENTER, DEG, dist, polar } from "./geometry";

/** The point nearest to t (on a half-unit grid) for which fn is true, or null if there is none.
    The grid runs `halfWidth` units west and east of the middle: a fight whose arena splits wider
    than 100 units passes its widest half width. */
export function nearestTo(t: Point, fn: (p: Point) => boolean, halfWidth: number): Point | null {
  let best: Point | null = null,
    bd = Infinity;
  for (let x = CENTER[0] - halfWidth; x <= CENTER[0] + halfWidth; x += 0.5)
    for (let y = 0; y <= 100; y += 0.5) {
      const p: Point = [x, y],
        d = dist(p, t);
      if (d < bd && fn(p)) {
        best = p;
        bd = d;
      }
    }
  return best;
}

/** The spot a zone shows: `ideal` when fn is true there, or else the nearest point where it is
    (next to a wall the ideal spot can be off the arena), or `ideal` if there is none. */
export const shownSpot = (ideal: Point, fn: (p: Point) => boolean, halfWidth: number): Point =>
  fn(ideal) ? ideal : (nearestTo(ideal, fn, halfWidth) ?? ideal);

/* Areas drawn one ray at a time from a point c, so their outline follows the round edges of the
   boss's reach, a puddle or a spread. A stretch is [lo, hi]: from lo to hi units out along a ray. */
export type Stretch = [number, number];
/** The shortest stretch an area keeps: a shorter one is left out. The app's choice. */
export const MIN_STRETCH = 0.3;
/** Every whole degree once round the circle, from `from` to `from + 360`: 361 rays, so the
    outline closes. Start from a ray that misses to draw the area as one piece. */
export const fullCircle = (from = 0): number[] => Array.from({ length: 361 }, (_x, d) => d + from);
/** One unit along the ray `deg` degrees clockwise from north. */
export const ray = (deg: number): Point => [Math.sin(deg * DEG), -Math.cos(deg * DEG)];
/** Where the ray from c at `deg` is inside the circle around q with radius rad (from solving
    |c + r * ray - q| = rad for r), or null if it misses. */
export function crossCircle(c: Point, deg: number, q: Point, rad: number): Stretch | null {
  const u = ray(deg),
    v: Point = [q[0] - c[0], q[1] - c[1]],
    b = u[0] * v[0] + u[1] * v[1],
    disc = b * b - (v[0] * v[0] + v[1] * v[1] - rad * rad);
  return disc > 0 ? [b - Math.sqrt(disc), b + Math.sqrt(disc)] : null;
}
/** How far the ray from c at `deg` runs before it leaves the arena. */
export function toEdge(c: Point, deg: number): number {
  const u = ray(deg),
    along = (ui: number, ci: number): number => (ui > 1e-9 ? (100 - ci) / ui : ui < -1e-9 ? -ci / ui : Infinity);
  return Math.min(along(u[0], c[0]), along(u[1], c[1]));
}
/** The stretches of one ray that are left once the circles are cut out of it, longest first. */
export function cutOut(parts: Stretch[], c: Point, deg: number, holes: Array<{ q: Point; r: number }>): Stretch[] {
  const longest = (ps: Stretch[]): Stretch[] => ps.filter(([lo, hi]) => hi - lo > MIN_STRETCH).sort((x, y) => y[1] - y[0] - (x[1] - x[0]));
  return holes.reduce((ps: Stretch[], h) => {
    const x = crossCircle(c, deg, h.q, h.r);
    return x
      ? longest(
          ps.flatMap(([lo, hi]): Stretch[] => [
            [lo, Math.min(hi, x[0])],
            [Math.max(lo, x[1]), hi],
          ]),
        )
      : ps;
  }, longest(parts));
}
/** The outline of an area seen from c over the rays at `degs`, one degree apart. `part` gives the
    area's stretch of each ray; a ray without one splits the area into pieces. An area all the
    way round with no ray left out is a ring: its outer edge, with the inner edge as a hole. Drawn
    as one polygon, it would show a line where the two edges join. */
export function rayArea(c: Point, degs: number[], part: (deg: number) => Stretch | null): PolyShape[] {
  const pieces: PolyShape[] = [];
  let inner: Point[] = [],
    outer: Point[] = [],
    split = false;
  const flush = (): void => {
    if (inner.length > 1) pieces.push({ poly: [...inner, ...outer.reverse()] });
    inner = [];
    outer = [];
  };
  for (const d of degs) {
    const f = part(d);
    if (!f) {
      split = true;
      flush();
      continue;
    }
    inner.push(polar(d, f[0], c));
    outer.push(polar(d, f[1], c));
  }
  if (!split && degs.length > 1 && degs[degs.length - 1] - degs[0] >= 360)
    return [{ poly: outer, ...(inner.some((p) => dist(p, c) > 0) ? { hole: inner } : {}) }];
  flush();
  return pieces;
}
/** True when p is at least d units from q. */
export const far = (p: Point, q: Point, d: number): boolean => dist(p, q) >= d;

/** How far your spot keeps from the other players who stand still, in arena units. The app's
    choice: a mark is 4.8 units across and yours has a glow round it, so at this distance yours
    covers none of their names. */
export const OFF_OTHERS = 5;
/** The rings tried around a spot for a free one, in arena units, and the step between the points
    on each, in degrees. */
const FREE_RINGS = Array.from({ length: 30 }, (_x, i) => 0.5 * (i + 1)),
  FREE_ARC = 15;

/** The other players with a set spot of their own at a step: everyone but those who stand with
    you. */
export const setSpotsOf = (st: Step): Point[] => Object.values(st.party ?? {}).flatMap((x): Point[] => (x === "you" ? [] : [x]));

/** Spot p, or when it stands on another player who stands still (`others`), the nearest point
    where `inside` holds (the correct area) that is `apart` (OFF_OTHERS) from them all, so your mark never
    covers theirs and stays correct. With no such point near, p. Every arena places you with it:
    the fight clock's correct route and the Learn pictures. */
export function clearOf(p: Point, inside: (q: Point) => boolean, others: readonly Point[], apart = OFF_OTHERS): Point {
  const clear = (q: Point): boolean => others.every((o) => dist(q, o) >= apart);
  if (clear(p)) return p;
  for (const r of FREE_RINGS) {
    let best: Point | undefined;
    for (let i = 0; i < 360 / FREE_ARC; i++) {
      const q = polar(i * FREE_ARC, r, p);
      if (inside(q) && clear(q) && (!best || dist(q, p) < dist(best, p))) best = q;
    }
    if (best) return best;
  }
  return p;
}
