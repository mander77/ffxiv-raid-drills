// Void Stardust: the correct areas: each puddle after the last, the first puddle, and the open
// ground for Comet's spread.

import { crossCircle, cutOut, nearestTo, rayArea, type Stretch, toEdge } from "../../../../../lib/areas";
import { angOf, CENTER, DEG, dist, inArena } from "../../../../../lib/geometry";
import type { Point, RuleZone, SlotName, StepResult, Zone } from "../../../../../types";
import { HITBOX, MELEE_R, PUDDLE_R, SPLIT_HALF_W, SPREAD_R } from "../../attacks";
import { OUTSIDE } from "../shared";
import { cometOpen, fixedAround, openSpots, openSpotter } from "./plan";

export function puddleAfter(c: Point = CENTER): (results: StepResult[]) => Zone {
  const rel = (p: Point): Point => [p[0] - c[0], p[1] - c[1]];
  return (results) => {
    const q: Point = results[results.length - 1].drop ?? [c[0], c[1] - OUTSIDE];
    const rq = Math.min(MELEE_R - 2.5, Math.max(8, Math.hypot(...rel(q))));
    const step = (2 * Math.asin(Math.min(1, (PUDDLE_R + 2.5) / (2 * rq)))) / DEG,
      ia = (angOf(rel(q)) + step) * DEG;
    const ideal: Point = [c[0] + rq * Math.sin(ia), c[1] - rq * Math.cos(ia)];
    const fn = (p: Point): boolean => {
      const dq = dist(p, q),
        r = Math.hypot(...rel(p)),
        cw = (angOf(rel(p)) - angOf(rel(q)) + 360) % 360;
      return inArena(p) && dq >= PUDDLE_R && dq <= PUDDLE_R + 6 && r >= 6 && r <= MELEE_R && cw > 3 && cw < 110;
    };
    // Next to a wall the ideal spot can be off the arena. Then the shown spot is the nearest correct one.
    const label = fn(ideal) ? ideal : (nearestTo(ideal, fn, SPLIT_HALF_W) ?? ideal);
    return { fn, label, show: [{ c: label, r: 4.5 }] };
  };
}
/** The next puddle around the arena center, as in the first Void Stardust. */
export const nextPuddle = puddleAfter();

/** The first puddle: within 9 units of `start`, and in the boss's max melee range. */
export function firstPuddle(start: Point, c: Point): Zone {
  const fn = (p: Point): boolean => inArena(p) && dist(p, start) <= 9 && dist(p, c) <= MELEE_R;
  const part = (deg: number): Stretch | null => {
    const x = crossCircle(c, deg, start, 9);
    if (!x) return null;
    const f: Stretch = [Math.max(0, x[0]), Math.min(x[1], MELEE_R, toEdge(c, deg))];
    return f[1] - f[0] > 0.3 ? f : null;
  };
  const degs = Array.from({ length: 361 }, (_x, d) => d);
  // Start from a ray that misses, so the area is drawn as one piece.
  const from = degs.find((d) => !part(d)) ?? 0;
  return {
    fn,
    label: start,
    show: rayArea(
      c,
      degs.map((d) => d + from),
      part,
    ),
  };
}

/** How far from a fixed Comet spot a click still counts: the app's choice. */
export const COMET_SPOT_REACH = 6;
export function cometSpread(s: SlotName, c: Point = CENTER, f = 0): (results: StepResult[]) => RuleZone {
  const fixed = fixedAround(c, f);
  const fn = cometOpen(c, f);
  const holes = fixed.map((m) => ({ q: m.p, r: SPREAD_R }));
  const part = (deg: number): Stretch | null => cutOut([[HITBOX + 2.5, toEdge(c, deg)]], c, deg, holes)[0] ?? null;
  const slices = [0, 90, 180, 270].flatMap((a) =>
    rayArea(
      c,
      Array.from({ length: 91 }, (_x, i) => f + a - 45 + i),
      part,
    ),
  );
  // Your shown spot: the one the others see you on (openSpots).
  const label = openSpots(c, f)[openSpotter(s)];
  const zone: RuleZone = { fn, label, show: slices };
  return () => zone;
}
