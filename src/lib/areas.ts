// Correct areas drawn one ray at a time, so their outlines follow round edges, and the grid search for
// the nearest correct point. Every fight's zones use them.

import type { Point, PolyShape } from "../types";
import { DEG, dist, polar } from "./geometry";

/** The point nearest to t (on a half-unit grid) for which fn is true, or null if there is none.
    The grid runs `halfWidth` units west and east of the middle: a fight whose arena splits wider
    than 100 units passes its widest half width. */
export function nearestTo(t: Point, fn: (p: Point) => boolean, halfWidth: number): Point | null {
  let best: Point | null = null,
    bd = Infinity;
  for (let x = 50 - halfWidth; x <= 50 + halfWidth; x += 0.5)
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

/* Areas drawn one ray at a time from a point c, so their outline follows the round edges of the
   boss's reach, a puddle or a spread. A stretch is [lo, hi]: from lo to hi units out along a ray. */
export type Stretch = [number, number];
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
  const longest = (ps: Stretch[]): Stretch[] => ps.filter(([lo, hi]) => hi - lo > 0.3).sort((x, y) => y[1] - y[0] - (x[1] - x[0]));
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
