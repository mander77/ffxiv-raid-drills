// The boss's weapons: the correct areas: the scythe spot, the axe spread, the tornado baits and
// the scythe's party stack.

import { crossCircle, cutOut, far, fullCircle, MIN_STRETCH, rayArea, type Stretch } from "../../../../../lib/areas";
import { addVec, angOf, CENTER, dist, polar, unit } from "../../../../../lib/geometry";
import type { Point, Role, Zone } from "../../../../../types";
import { RAW_STACK_HALF, SCYTHE_CLEAR_DEG, SCYTHE_SAFE, SPREAD_R, TORNADO_R } from "../../attacks";
import { POINT_AT } from "../shared";
import { AXE_SPREAD_SPOTS, SCYTHE_STACK_AT } from "./plan";

/** How far from the scythe spot a click still counts, before the safe ground cuts it down: the
    app's choice. */
const SCYTHE_REACH = 5;

/* The scythe's correct area: within SCYTHE_REACH of your spot (its best spot), but only where
   nothing else hits you. The donut leaves only SCYTHE_SAFE around him, and the next player's
   protean cone starts SCYTHE_CLEAR_DEG off your clock spot. The map draws the same area. */
export function scytheSpot(P: Point, spot: Point): Zone {
  const mine = angOf([spot[0] - P[0], spot[1] - P[1]]);
  /** How many degrees the direction from him to p is off your clock spot. */
  const off = (p: Point): number => Math.abs(((angOf([p[0] - P[0], p[1] - P[1]]) - mine + 540) % 360) - 180);
  const fn = (p: Point): boolean => dist(p, spot) <= SCYTHE_REACH && dist(p, P) <= SCYTHE_SAFE && off(p) < SCYTHE_CLEAR_DEG;
  // Each ray from him: the stretch of it that is near the spot and inside the safe ring.
  const part = (deg: number): Stretch | null => {
    const x = crossCircle(P, deg, spot, SCYTHE_REACH);
    if (!x) return null;
    const f: Stretch = [Math.max(0, x[0]), Math.min(x[1], SCYTHE_SAFE)];
    return f[1] - f[0] > MIN_STRETCH ? f : null;
  };
  const edge = Math.ceil(SCYTHE_CLEAR_DEG) - 1;
  const degs = Array.from({ length: 2 * edge + 1 }, (_x, k) => mine - edge + k);
  return { fn, label: spot, show: rayArea(P, degs, part) };
}

/** How far from your axe spread spot a click still counts: the app's choice. */
const AXE_SPOT_REACH = 10;
/* Your axe spread area: near your spot, but a spread (6 yalms) away from the other five spread
   spots, so your AoE misses them and theirs misses you. */
export function axeSpread(role: Role): Zone {
  const c = AXE_SPREAD_SPOTS[role];
  const holes = Object.entries(AXE_SPREAD_SPOTS)
    .filter(([l]) => l !== role)
    .map(([, q]) => ({ q, r: SPREAD_R }));
  const fn = (p: Point): boolean => dist(p, c) <= AXE_SPOT_REACH && holes.every((h) => far(p, h.q, h.r));
  const part = (deg: number): Stretch | null => cutOut([[0, AXE_SPOT_REACH]], c, deg, holes)[0] ?? null;
  return {
    fn,
    label: c,
    show: rayArea(c, fullCircle(), part),
  };
}
/** How far from its middle a click on a tornado bait spot still counts. The app's choice. */
const TORNADO_BAIT_R = 6.5;
/** Your tornado bait spot: around `bait`, but never inside the tornado, where you would be knocked
    back. After the answer it shows as the circle with the tornado cut out of it. */
export function tornadoBait(bait: Point, tornado: Point): Zone {
  const outline = Array.from({ length: 48 }, (_, i) => polar(i * 7.5, TORNADO_BAIT_R, bait)).map((p) =>
    dist(p, tornado) < TORNADO_R ? addVec(tornado, unit([p[0] - tornado[0], p[1] - tornado[1]]), TORNADO_R) : p,
  );
  return { fn: (p) => dist(p, bait) <= TORNADO_BAIT_R && dist(p, tornado) >= TORNADO_R, label: bait, show: [{ poly: outline }] };
}
const STACK_EDGE = [-1, -0.5, 0, 0.5, 1].map((k) => 180 + k * RAW_STACK_HALF);
export const SCYTHE_STACK: Zone = {
  fn: (p) => {
    const v: Point = [p[0] - CENTER[0], p[1] - CENTER[1]],
      r = Math.hypot(v[0], v[1]);
    return r >= 11 && r <= 40 && Math.abs(angOf(v) - 180) <= RAW_STACK_HALF;
  },
  label: SCYTHE_STACK_AT,
  show: [{ poly: [...STACK_EDGE.map((a) => POINT_AT(a, 11)), ...[...STACK_EDGE].reverse().map((a) => POINT_AT(a, 34))] }],
};
