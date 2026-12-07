// Ecliptic Stampede: the correct areas: the inner puddles, the fireball spots, and a melee's and a
// tank's spot in their tower.

import { crossCircle, cutOut, nearestTo, rayArea, type Stretch, toEdge } from "../../../../../lib/areas";
import { CENTER, DEG, dist, inArena, inZone } from "../../../../../lib/geometry";
import type { CircleZone, Point, RectZone, StepResult, Zone } from "../../../../../types";
import { ATOMIC_PUDDLE, FOUR_WAY_HALF, SPLIT_HALF_W, TANK_TOWER_R, TOWER_R } from "../../attacks";
import { ECL_SOAK_R, ECL_TOWERS, type EclMeteors, type EclWall, wallSpots } from "./plan";

/** How far your two inner puddles may go from your wall, and from the north-south line through
    the middle (so they stay clear of the corners). The app's choice: the owner wants them only
    clear of the corners and of the middle of each tower. */
const INNER_DEPTH = 30,
  INNER_HALF_W = 25;

/* Your fifth and sixth Ecliptic puddles: anywhere just inside your wall puddles, clear of the
   corners, clear of the middle of each tower, and clear of every puddle you dropped. Together
   the six puddles end up as a triangle against the wall. `best` is the app's example spot. The
   map draws the area as rays from the boss, with the towers' middles and the puddles cut out. */
export function innerPuddle(wall: EclWall, best: Point): (results: StepResult[]) => Zone {
  const north = wall === "north";
  return (results) => {
    const holes = [
      ...ECL_TOWERS.map((q) => ({ q, r: ECL_SOAK_R + ATOMIC_PUDDLE.r })),
      ...results.flatMap((r) => (r.drop ? [{ q: r.drop, r: ATOMIC_PUDDLE.r }] : [])),
    ];
    const fn = (p: Point): boolean =>
      inArena(p) &&
      Math.abs(p[0] - 50) <= INNER_HALF_W &&
      (north ? p[1] <= INNER_DEPTH : p[1] >= 100 - INNER_DEPTH) &&
      holes.every((h) => dist(p, h.q) > h.r);
    const part = (deg: number): Stretch | null => {
      const cos = Math.abs(Math.cos(deg * DEG)),
        sin = Math.abs(Math.sin(deg * DEG));
      const far = Math.min(toEdge(CENTER, deg), sin > 1e-9 ? INNER_HALF_W / sin : Infinity);
      return cutOut([[(50 - INNER_DEPTH) / cos, far]], CENTER, deg, holes)[0] ?? null;
    };
    const mid = north ? 0 : 180;
    const degs = Array.from({ length: 101 }, (_x, i) => mid - 50 + i);
    const label = fn(best) ? best : (nearestTo(best, fn, SPLIT_HALF_W) ?? best);
    return { fn, label, show: rayArea(CENTER, degs, part) };
  };
}

/** Your Two-way Fireball spot: the east or west Line Stack, `at` units out from the boss. */
export function twoWaySpot(east: boolean, [lo, hi, best]: readonly [number, number, number]): Zone {
  const sx = east ? 1 : -1,
    rect: RectZone["rect"] = [Math.min(50 + sx * lo, 50 + sx * hi), 43, Math.max(50 + sx * lo, 50 + sx * hi), 57];
  return { fn: (p) => inZone(p, { rect }), label: [50 + sx * best, 50], show: [{ rect }] };
}

/** Your Four-way Fireball spot by the boss: the circle, less the parts inside the two Line Stacks
    beside yours. Those two run square to your own line, through the boss, so a spot is out of them
    when it is at least half a line's width out along your own line. */
export function fourWayNear(deg: number, { c, r }: CircleZone): Zone {
  const out = (p: Point): number => (p[0] - 50) * Math.sin(deg * DEG) - (p[1] - 50) * Math.cos(deg * DEG);
  const part = (d: number): Stretch | null => {
    const x = crossCircle(CENTER, d, c, r);
    if (!x) return null;
    const lo = Math.max(x[0], FOUR_WAY_HALF / Math.cos((d - deg) * DEG));
    return x[1] - lo > 0.3 ? [lo, x[1]] : null;
  };
  return {
    fn: (p) => dist(p, c) <= r && out(p) >= FOUR_WAY_HALF,
    label: c,
    show: rayArea(
      CENTER,
      Array.from({ length: 81 }, (_x, i) => deg - 40 + i),
      part,
    ),
  };
}

/** A tethered player's Four-way Fireball spot, out on the intercard: the circle, with the fire
    puddles on the floor cut out. */
export function fourWayOut(deg: number, { c, r }: CircleZone, meteors: EclMeteors): Zone {
  const holes = [...wallSpots("north", meteors), ...wallSpots("south", meteors)].map((q) => ({ q, r: ATOMIC_PUDDLE.r }));
  const part = (d: number): Stretch | null => {
    const x = crossCircle(CENTER, d, c, r);
    return x ? (cutOut([x], CENTER, d, holes)[0] ?? null) : null;
  };
  return {
    fn: (p) => dist(p, c) <= r && holes.every((h) => dist(p, h.q) > h.r),
    label: c,
    show: rayArea(
      CENTER,
      Array.from({ length: 41 }, (_x, i) => deg - 20 + i),
      part,
    ),
  };
}

/** A melee's spot in a two-player tower: near its edge spot and inside the tower, but out of the
    dead-center spot of the healer or ranged (ECL_SOAK_R from the middle), so the tether goes to them. */
export function meleeTowerZone(tower: Point, edge: Point): Zone {
  const hole = [{ q: tower, r: ECL_SOAK_R }];
  const part = (deg: number): Stretch | null => {
    // The edge spot is inside the tower, so the ray always leaves the tower's ring at inTower[1].
    const inTower = crossCircle(edge, deg, tower, TOWER_R),
      reach = Math.min(ECL_SOAK_R, inTower ? inTower[1] : ECL_SOAK_R);
    return cutOut([[0, reach]], edge, deg, hole).find((f) => f[0] < 0.01) ?? null;
  };
  return {
    fn: (p) => dist(p, edge) <= ECL_SOAK_R && dist(p, tower) > ECL_SOAK_R && dist(p, tower) <= TOWER_R,
    label: edge,
    show: rayArea(
      edge,
      Array.from({ length: 361 }, (_x, d) => d),
      part,
    ),
  };
}
/** A tank's spot in its tank tower: anywhere in it (the owner, 2026-11-29), but out of the fire
    puddles on the floor, which can reach into it. */
export function tankTowerZone(tower: Point, meteors: EclMeteors): Zone {
  const R = TANK_TOWER_R,
    holes = [...wallSpots("north", meteors), ...wallSpots("south", meteors)].map((q) => ({ q, r: ATOMIC_PUDDLE.r }));
  const part = (deg: number): Stretch | null => cutOut([[0, R]], tower, deg, holes).find((f) => f[0] < 0.01) ?? null;
  return {
    fn: (p) => dist(p, tower) <= R && holes.every((h) => dist(p, h.q) > h.r),
    label: tower,
    show: rayArea(
      tower,
      Array.from({ length: 361 }, (_x, d) => d),
      part,
    ),
  };
}
