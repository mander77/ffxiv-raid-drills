// Arena Split: the correct areas: the puddles, the tether and marker spots at the lineup, the
// towers that knock you across or along, and the spots before Flatliner.

import { crossCircle, fullCircle, MIN_STRETCH, ray, rayArea, type Stretch, shownSpot } from "../../../../../lib/areas";
import type { Band } from "../../../../../lib/attacks";
import { addVec, CENTER, dist, inZone, polar, thrownTo, unit, zoneCenter } from "../../../../../lib/geometry";
import { isSupport } from "../../../../../lib/party";
import { stackSpot } from "../../../../../lib/partyRoute";
import type { Point, RectZone, Role, RuleZone, StepResult, Zone } from "../../../../../types";
import {
  FLATLINER_KNOCKBACK,
  MAJESTIC_PUDDLE,
  MELEE_R,
  PLATFORM_X,
  SPLIT_HALF_W,
  TETHER_STRETCH,
  TOWER_KNOCKBACK,
  TOWER_R,
  wrathLine,
} from "../../attacks";
import {
  firstTower,
  halfX,
  type Knock,
  otherHalf,
  otherSide,
  platformMid,
  SPLIT_INNER,
  SPLIT_TOWER,
  type SplitEnd,
  type SplitHalf,
  type SplitSide,
  WAYMARK,
} from "./plan";

/* Majestic Meteor: three puddles drop on the party, 2 seconds apart. The first goes in close, at
   the middle of the platform's inner edge. Each next one goes just outside the last, tight
   against the inner edge, toward your end (the owner's strat). The next spot is judged from
   where the last puddle actually dropped. */
/** The inner edge of a platform, where the second and third puddles go: tight against the gap
    (Hector's video). Its width is the app's choice. */
export const INNER_STRIP: Record<SplitSide, [number, number]> = {
  west: [PLATFORM_X.west[1] - 6.5, PLATFORM_X.west[1]],
  east: [PLATFORM_X.east[0], PLATFORM_X.east[0] + 6.5],
};
export function splitPuddleAfter(side: SplitSide, end: SplitEnd): (results: StepResult[]) => Zone {
  const [xa, xb] = INNER_STRIP[side],
    dir = end === "north" ? -1 : 1,
    R = MAJESTIC_PUDDLE.r;
  return (results) => {
    const q: Point = results[results.length - 1].drop ?? zoneCenter(SPLIT_INNER[side]);
    const fn = (p: Point): boolean => {
      const d = dist(p, q);
      return p[1] >= 0 && p[1] <= 100 && p[0] >= xa && p[0] <= xb && (p[1] - q[1]) * dir > 0 && d >= R && d <= R + 6;
    };
    const ideal: Point = [(xa + xb) / 2, q[1] + dir * (R + 1)];
    const label = shownSpot(ideal, fn, SPLIT_HALF_W);
    return { fn, label, show: [{ c: label, r: 4.5 }] };
  };
}
/** One side of a convex shape: the points p with n·p < d are inside it. */
interface Side {
  n: Point;
  d: number;
}
/** What a zone leaves out: a circle, or a convex shape (a band, a wedge) given by its sides. */
type Hole = { q: Point; r: number } | { sides: readonly Side[] };
const dot = (a: Point, b: Point): number => a[0] * b[0] + a[1] * b[1];
/** A band (a line attack) as a hole: its rectangle, from where it starts to where it ends. */
const bandHole = (b: Band): Hole => {
  const a: Point = [b.x, b.y],
    e: Point = [b.x2, b.y2],
    u = unit([e[0] - a[0], e[1] - a[1]]),
    n: Point = [-u[1], u[0]];
  return {
    sides: [
      { n, d: dot(n, a) + b.w / 2 },
      { n: [-n[0], -n[1]], d: -dot(n, a) + b.w / 2 },
      { n: u, d: dot(u, e) },
      { n: [-u[0], -u[1]], d: -dot(u, a) },
    ],
  };
};
/** The spots where a line `w` wide, from `from` through you, would hit a player at `at`: a wedge
    from `from` around the way to `at`. */
export const lineWouldHit = (from: Point, at: Point, w: number): Hole => {
  const v: Point = [at[0] - from[0], at[1] - from[1]],
    k = Math.hypot(v[0], v[1]);
  const a = Math.asin(Math.min(1, w / 2 / k)),
    b = Math.atan2(v[1], v[0]);
  // Each edge of the wedge, with its normal pointing out of the wedge.
  const edge = (deg: number, out: number): Side => {
    const n: Point = [-Math.sin(deg) * out, Math.cos(deg) * out];
    return { n, d: dot(n, from) };
  };
  return { sides: [edge(b + a, 1), edge(b - a, -1)] };
};
/** True when p is clear of the hole. */
export const clearOf = (p: Point, h: Hole): boolean => ("q" in h ? dist(p, h.q) >= h.r : h.sides.some((s) => dot(s.n, p) >= s.d));
/** Where the ray from c at `deg` is inside the hole, or null if it misses. */
function crossHole(c: Point, deg: number, h: Hole): Stretch | null {
  if ("q" in h) return crossCircle(c, deg, h.q, h.r);
  const u = ray(deg);
  let lo = -Infinity,
    hi = Infinity;
  for (const s of h.sides) {
    const s0 = dot(s.n, c),
      s1 = dot(s.n, u);
    if (Math.abs(s1) < 1e-9) {
      if (s0 >= s.d) return null;
      continue;
    }
    const t = (s.d - s0) / s1;
    if (s1 > 0) hi = Math.min(hi, t);
    else lo = Math.max(lo, t);
  }
  return lo < hi ? [lo, hi] : null;
}
/** The longest stretch of the ray from c at `deg`, up to `to`, outside every hole. */
function clearStretch(c: Point, deg: number, to: number, holes: readonly Hole[]): Stretch | null {
  const parts = holes.reduce(
    (ps: Stretch[], h) => {
      const x = crossHole(c, deg, h);
      return x
        ? ps
            .flatMap(([lo, hi]): Stretch[] => [
              [lo, Math.min(hi, x[0])],
              [Math.max(lo, x[1]), hi],
            ])
            .filter(([lo, hi]) => hi - lo > MIN_STRETCH)
        : ps;
    },
    [[0, to]],
  );
  return parts.sort((x, y) => y[1] - y[0] - (x[1] - x[0]))[0] ?? null;
}
/** The zone `base` (the area within rayLength(deg) of c along each ray) without the last puddle. The
    last puddle is still on the floor when the tethers and markers resolve: it goes off 0.2
    seconds after Fire Breath (cactbot). `best` is the spot to show when it is clear. `away`
    leaves out more circles and bands. */
function outOfLastPuddle(
  base: Zone,
  c: Point,
  rayLength: (deg: number) => number,
  best: Point,
  away: readonly Hole[] = [],
): (results: StepResult[]) => Zone {
  return (results) => {
    const drops = results.flatMap((r) => (r.drop ? [r.drop] : [])),
      last = drops[drops.length - 1];
    const holes: Hole[] = [...(last ? [{ q: last, r: MAJESTIC_PUDDLE.r }] : []), ...away];
    const fn = (p: Point): boolean => inZone(p, base) && holes.every((h) => clearOf(p, h));
    const part = (deg: number): Stretch | null => clearStretch(c, deg, rayLength(deg), holes);
    // Start from a ray that misses, so the area is drawn as one piece.
    const from = fullCircle().find((d) => !part(d)) ?? 0;
    return { fn, label: shownSpot(best, fn, SPLIT_HALF_W), show: rayArea(c, fullCircle(from), part) };
  };
}
/** How far a ray from the middle of a rectangle runs before it leaves it. */
const rectRayLength =
  (rect: RectZone["rect"]) =>
  (deg: number): number => {
    const u = ray(deg),
      hw = (rect[2] - rect[0]) / 2,
      hh = (rect[3] - rect[1]) / 2;
    return Math.min(Math.abs(u[0]) > 1e-9 ? hw / Math.abs(u[0]) : Infinity, Math.abs(u[1]) > 1e-9 ? hh / Math.abs(u[1]) : Infinity);
  };
/** A zone from a rectangle, without the last puddle (and `away`), best at `best`. */
const rectOutOfLastPuddle = (rect: RectZone["rect"], best: Point, away: readonly Hole[] = []): ((results: StepResult[]) => Zone) =>
  outOfLastPuddle({ rect }, zoneCenter({ rect }), rectRayLength(rect), best, away);

/** How deep the wall strip is where a tether stretches: the app's choice. */
export const WALL_STRIP = 5;
/** How far from a waymark's center a marker may stand: the app's choice. */
const WAYMARK_R = 6.5;
/** The best tether spot: the north or south wall at `end`, just outside the portal lines, so the
    tether makes room for the others (Hector's video). */
export function tetherBest(side: SplitSide, end: SplitEnd, covered: SplitHalf): Point {
  const [x0] = halfX(side, otherHalf(covered)),
    m = platformMid(side);
  return [x0 === m ? m + WALL_STRIP : m - WALL_STRIP, end === "north" ? WALL_STRIP / 2 : 100 - WALL_STRIP / 2];
}
/** Where a tether stretches: the north or south wall at your end, in the half of the platform
    the portal lines leave safe, far enough from the portal to be stretched. It leaves out the
    lines that go off then (`lines`), and the spots from which your own line, from the portal
    through you, would hit another player at the lineup (`players`). */
export interface TetherSpotOptions {
  side: SplitSide;
  end: SplitEnd;
  covered: SplitHalf;
  portal: Point;
  lines: readonly Band[];
  players: readonly Point[];
}

export function tetherSpot({ side, end, covered, portal, lines, players }: TetherSpotOptions): (results: StepResult[]) => Zone {
  const [x0, x1] = halfX(side, otherHalf(covered));
  const [y0, y1] = end === "north" ? [0, WALL_STRIP] : [100 - WALL_STRIP, 100];
  const best = tetherBest(side, end, covered),
    own = wrathLine(portal, best).w;
  return rectOutOfLastPuddle([x0, y0, x1, y1], best, [
    { q: portal, r: TETHER_STRETCH },
    ...lines.map(bandHole),
    ...players.map((p) => lineWouldHit(portal, p, own)),
  ]);
}
/** Where a Fire Breath marker stands: the corner of the number waymark at your end that is
    nearest the wall, on the side of the waymark the portal lines leave safe (Hector's video). The
    other tethers' lines pass just by it, so the area leaves them out (the owner's choice). */
export function markerSpot(side: SplitSide, end: SplitEnd, covered: SplitHalf, lines: readonly Band[]): (results: StepResult[]) => Zone {
  return rectOutOfLastPuddle(markerRect(side, end, covered), markerCorner(side, end, covered), lines.map(bandHole));
}
/** The box around the waymark's corner where a Fire Breath marker may stand. */
export function markerRect(side: SplitSide, end: SplitEnd, covered: SplitHalf): RectZone["rect"] {
  const { p } = WAYMARK[side][end],
    [h0, h1] = halfX(side, otherHalf(covered));
  const x0 = Math.max(h0, p[0] - WAYMARK_R),
    x1 = Math.min(h1, p[0] + WAYMARK_R);
  const [y0, y1] = end === "north" ? [p[1] - WAYMARK_R, p[1]] : [p[1], p[1] + WAYMARK_R];
  return [x0, y0, x1, y1];
}
/** The best spot of a marker's area, before any puddle drops: the corner, or the nearest spot to
    it that the lines miss. */
export function markerBest(side: SplitSide, end: SplitEnd, covered: SplitHalf, lines: readonly Band[]): Point {
  const rect = markerRect(side, end, covered),
    corner = markerCorner(side, end, covered),
    holes = lines.map(bandHole);
  const fn = (p: Point): boolean => inZone(p, { rect }) && holes.every((h) => clearOf(p, h));
  return shownSpot(corner, fn, SPLIT_HALF_W);
}
/** The corner of the number waymark at one end of a platform where a Fire Breath marker stands:
    toward the wall, on the side of the waymark the portal lines leave safe. It sits just off the
    waymark's square (6 units across). */
export const markerCorner = (side: SplitSide, end: SplitEnd, covered: SplitHalf): Point => {
  const { p } = WAYMARK[side][end],
    safeOuter = covered === "inner";
  const sx = (side === "west") === safeOuter ? -1 : 1,
    sy = end === "north" ? -1 : 1;
  return [p[0] + sx * 5.5, p[1] + sy * 5.5];
};

/* The Arena Split towers. Each one knocks the players in it 23 yalms straight away from its
   middle (TOWER_KNOCKBACK, BossMod), so where you stand in it decides where you land (Hector's
   video, 13:08). To cross, stand on the side facing the other platform. To stay, stand on the
   side facing the platform's middle: you land at its other end. */
/** The way a tower at (side, end) knocks you, as a unit vector. */
export const knockDir = (side: SplitSide, end: SplitEnd, knock: Knock): Point =>
  knock === "across" ? [side === "west" ? 1 : -1, 0] : [0, end === "north" ? 1 : -1];
/** The part of the tower at (side, end) that sends you `knock`: the spots from which the
    knockback, straight out from the tower's middle, lands you on the right platform. From the
    SW tower, to cross that is about straight east, or a little north-east; further round, the
    knockback throws you off the arena or into the gap. */
export function towerHalf(side: SplitSide, end: SplitEnd, knock: Knock): Zone {
  // It depends only on these three, and it takes a while to build, so each is built once.
  const key = side + end + knock,
    known = TOWER_ZONES.get(key);
  if (known) return known;
  const zone = buildTowerHalf(side, end, knock);
  TOWER_ZONES.set(key, zone);
  return zone;
}
const TOWER_ZONES = new Map<string, Zone>();
function buildTowerHalf(side: SplitSide, end: SplitEnd, knock: Knock): Zone {
  const c = SPLIT_TOWER[side][end],
    d = knockDir(side, end, knock);
  const fn = (p: Point): boolean => {
    const r = dist(p, c);
    return r >= TOWER_CORE && r <= TOWER_R && landsWell(side, end, knock, knockedFrom(c, p));
  };
  // Each ray from the middle: the stretch of it that lands you where you need to go.
  const part = (deg: number): Stretch | null => {
    const ok = Array.from({ length: 41 }, (_x, i) => TOWER_CORE + ((TOWER_R - TOWER_CORE) * i) / 40).filter((r) => fn(polar(deg, r, c)));
    return ok.length ? [ok[0], ok[ok.length - 1]] : null;
  };
  const best = addVec(c, d, TOWER_R / 2);
  // The outline samples 41 x 360 points, and most screens never draw it, so it is built the first
  // time it is read and kept.
  let show: RuleZone["show"] | undefined;
  return {
    fn,
    label: shownSpot(best, fn, SPLIT_HALF_W),
    get show() {
      if (!show) {
        const degs = Array.from({ length: 360 }, (_x, i) => i),
          from = degs.find((g) => !part(g)) ?? 0;
        show = rayArea(
          c,
          degs.map((g) => g + from),
          part,
        );
      }
      return show;
    },
  };
}
/** Where a tower at c knocks a player standing at p: TOWER_KNOCKBACK straight away from c. */
const knockedFrom = (c: Point, p: Point): Point => thrownTo(c, TOWER_KNOCKBACK, p);
/** How close to a platform's edge a landing may be, and how far out from a tower's middle a
    spot must be to have a clear way out: the app's choice. */
const LAND_MARGIN = 2.5,
  TOWER_CORE = 1;
/** Where the tower at (side, end) must throw you to send you `knock`: the landing rule of its
    knockback (landsWell). */
export const towerLands =
  (side: SplitSide, end: SplitEnd, knock: Knock) =>
  (q: Point): boolean =>
    landsWell(side, end, knock, q);
/** True when a landing at q is where `knock` must send you from the tower at (side, end): on the
    other platform, or on yours at its other end. Off the platforms you fall. */
function landsWell(side: SplitSide, end: SplitEnd, knock: Knock, q: Point): boolean {
  const [x0, x1] = PLATFORM_X[knock === "across" ? otherSide(side) : side];
  if (q[0] < x0 + LAND_MARGIN || q[0] > x1 - LAND_MARGIN || q[1] < LAND_MARGIN || q[1] > 100 - LAND_MARGIN) return false;
  return knock === "across" || (end === "north" ? q[1] > 50 : q[1] < 50);
}
/** A lineup spot after Flatliner: the south end of a platform (healers and melee), or the north end
    (tanks and ranged). */
export const lineupZone = (side: SplitSide, end: SplitEnd = "south"): RectZone => ({
  rect: end === "south" ? [PLATFORM_X[side][0], 52, PLATFORM_X[side][1], 92] : [PLATFORM_X[side][0], 8, PLATFORM_X[side][1], 48],
});
/** Where a player stands at the lineup: their pair's spot, the support in the middle of it and the
    DPS beside them (Hector's video, 12:23: "stay roughly in pairs"). */
export const lineupSpot = (x: Role): Point => {
  const q = firstTower(x),
    c = zoneCenter(lineupZone(q.side, q.end));
  return isSupport(x) ? c : stackSpot(x, c);
};
/** Where a player stands before Flatliner, so it throws them to their lineup spot: the support
    on the best spot, and the DPS beside them, inside the spots that throw them there too. */
export const flatlinerSpotOf = (x: Role): Point => {
  const q = firstTower(x),
    z = flatlinerSpot(q.side, q.end),
    c = "fn" in z ? z.label : zoneCenter(z);
  return isSupport(x) ? c : stackSpot(x, c, { inside: (p) => inZone(p, z) });
};
/** Before Flatliner: the spots up to max melee from which its knockback, straight out from the
    arena's center, lands you in your lineup spot. The best one lands you in its middle. */
export function flatlinerSpot(side: SplitSide, end: SplitEnd = "south"): Zone {
  const known = FLATLINER_ZONES.get(side + end);
  if (known) return known;
  const lands = flatlinerLands(side, end);
  const fn = (p: Point): boolean => {
    const r = dist(p, CENTER);
    return r > 0.5 && r <= MELEE_R && lands(thrownTo(CENTER, FLATLINER_KNOCKBACK, p));
  };
  const part = (deg: number): Stretch | null => {
    const ok = Array.from({ length: 41 }, (_x, i) => (MELEE_R * i) / 40).filter((r) => fn(polar(deg, r, CENTER)));
    return ok.length ? [ok[0], ok[ok.length - 1]] : null;
  };
  const degs = Array.from({ length: 360 }, (_x, i) => i),
    from = degs.find((g) => !part(g)) ?? 0;
  const mid = zoneCenter(lineupZone(side, end)),
    best = addVec(CENTER, unit([mid[0] - CENTER[0], mid[1] - CENTER[1]]), dist(mid, CENTER) - FLATLINER_KNOCKBACK);
  const zone: Zone = {
    fn,
    label: shownSpot(best, fn, SPLIT_HALF_W),
    show: rayArea(
      CENTER,
      degs.map((g) => g + from),
      part,
    ),
  };
  FLATLINER_ZONES.set(side + end, zone);
  return zone;
}
const FLATLINER_ZONES = new Map<string, Zone>();
/** Where Flatliner must throw you: inside your lineup spot, clear of the platform's sides. */
export function flatlinerLands(side: SplitSide, end: SplitEnd = "south"): (q: Point) => boolean {
  const [x0, y0, x1, y1] = lineupZone(side, end).rect;
  return (q) => q[0] >= x0 + LAND_MARGIN && q[0] <= x1 - LAND_MARGIN && q[1] >= y0 && q[1] <= y1;
}
