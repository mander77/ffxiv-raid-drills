// Arena geometry. The arena is 100 x 100 units, north is up, y grows south.
import type { CircleZone, Overlay, Point, PolyShape, RectZone, Step, StepResult, TakeTether, Zone, ZoneShape } from "../types";

/** Turn a point a quarter turn clockwise about the arena center, `quarterTurns` times. */
export function rot(p: Point, quarterTurns: number): Point {
  let x = p[0],
    y = p[1];
  for (let i = 0; i < quarterTurns; i++) {
    const nx = 100 - y,
      ny = x;
    x = nx;
    y = ny;
  }
  return [x, y];
}

/** A circle, a rectangle or a polygon turned a quarter turn `quarterTurns` times, keeping its look. */
function rotShape<S extends CircleZone | RectZone | PolyShape>(sh: S, quarterTurns: number): S {
  if ("c" in sh) return { ...sh, c: rot(sh.c, quarterTurns) };
  if ("poly" in sh)
    return {
      ...sh,
      poly: sh.poly.map((p) => rot(p, quarterTurns)),
      ...(sh.hole ? { hole: sh.hole.map((p) => rot(p, quarterTurns)) } : {}),
    };
  const a = rot([sh.rect[0], sh.rect[1]], quarterTurns),
    b = rot([sh.rect[2], sh.rect[3]], quarterTurns);
  return { ...sh, rect: [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])] };
}

/** A zone turned a quarter turn `quarterTurns` times. A rule zone turns its shapes, its holes and
    its label, and its rule reads a turned point by turning it back first. */
export function rotZone(z: Zone, quarterTurns: number): Zone {
  if (!quarterTurns) return z;
  // TS note: `"fn" in z` checks for a field at run time. TypeScript also uses it to narrow
  // the type: inside this branch z is a RuleZone, after it a CircleZone or a RectZone.
  // It plays the same role as `if (z is RuleZone r)` pattern matching in C#.
  if ("fn" in z) {
    const back = (4 - (quarterTurns % 4)) % 4;
    return {
      fn: (p) => z.fn(rot(p, back)),
      label: rot(z.label, quarterTurns),
      show: z.show.map((sh) => rotShape(sh, quarterTurns)),
      ...(z.holes ? { holes: z.holes.map((h) => rotShape(h, quarterTurns)) } : {}),
    };
  }
  return rotShape(z, quarterTurns);
}

/** Turn anything with x/y (and x2/y2, or a facing f) a quarter turn `quarterTurns` times. */
// TS note: `as Record<string, unknown>` is a type assertion. It changes what the compiler
// believes about a value, and it changes nothing at run time. A C# cast can throw;
// a TypeScript assertion never checks. Use assertions only where the code checks the value itself,
// as the typeof tests below do.
export function rotOverlay<T extends object>(o: T, quarterTurns: number): T {
  if (!quarterTurns) return o;
  const src = o as Record<string, unknown>,
    n: Record<string, unknown> = { ...src };
  if (typeof src.x === "number" && typeof src.y === "number") {
    const p = rot([src.x, src.y], quarterTurns);
    n.x = p[0];
    n.y = p[1];
  }
  if (typeof src.x2 === "number" && typeof src.y2 === "number") {
    const p = rot([src.x2, src.y2], quarterTurns);
    n.x2 = p[0];
    n.y2 = p[1];
  }
  if (typeof src.f === "number") n.f = (src.f + 90 * quarterTurns) % 360;
  return n as T;
}

/** Whether point p is inside zone z: in its circle or rectangle, or passing its rule. */
export function inZone(p: Point, z: Zone): boolean {
  if ("fn" in z) return z.fn(p);
  if ("c" in z) return Math.hypot(p[0] - z.c[0], p[1] - z.c[1]) <= z.r;
  return p[0] >= z.rect[0] && p[0] <= z.rect[2] && p[1] >= z.rect[1] && p[1] <= z.rect[3];
}

/** The middle of a zone: a circle's center, a rectangle's middle, or a rule zone's `label` spot.
    Watch the Correct Moves answers there. */
export function zoneCenter(z: Zone): Point {
  if ("fn" in z) return z.label;
  if ("c" in z) return z.c;
  return [(z.rect[0] + z.rect[2]) / 2, (z.rect[1] + z.rect[3]) / 2];
}

/** The corners of the box around a zone, so a whole area can stay in view, or a label clear of
    it, not only its middle. */
export function zoneCorners(z: ZoneShape): Point[] {
  if ("fn" in z) return z.show.flatMap(zoneCorners);
  if ("c" in z) {
    const [x, y] = z.c;
    return [
      [x - z.r, y - z.r],
      [x + z.r, y + z.r],
    ];
  }
  if ("rect" in z) {
    const [x0, y0, x1, y1] = z.rect;
    return [
      [x0, y0],
      [x1, y1],
    ];
  }
  return z.poly;
}

/** Round to 2 decimals for SVG attributes. */
export const round2 = (n: number): number => Math.round(n * 100) / 100;

/* Vector helpers for drills built from the path of the boss.
   Angles are degrees clockwise from north, and y grows south. */
export const DEG = Math.PI / 180;
// TS note: `(v: Point): Point => ...` is an arrow function with typed parameters and a typed result,
// like a C# lambda stored in a Func<Point, Point>. The return type makes the compiler check
// that the body really returns a two-number tuple.
export const unit = (v: Point): Point => {
  const l = Math.hypot(v[0], v[1]) || 1;
  return [v[0] / l, v[1] / l];
};
// TS note: `k = 1` is a default parameter value, as in C#. Its type (number) comes from the default.
export const addVec = (a: Point, b: Point, k = 1): Point => [a[0] + b[0] * k, a[1] + b[1] * k];
export const leftOf = (d: Point): Point => [d[1], -d[0]];
export const angOf = (d: Point): number => (Math.atan2(d[0], -d[1]) / DEG + 360) % 360;
/** The arena's center. */
export const CENTER: Point = [50, 50];
/** The point r units from c, `deg` degrees clockwise from north. */
export const polar = (deg: number, r: number, c: Point = CENTER): Point => [c[0] + r * Math.sin(deg * DEG), c[1] - r * Math.cos(deg * DEG)];
/** The distance between two points. */
export const dist = (p: Point, q: Point): number => Math.hypot(p[0] - q[0], p[1] - q[1]);
/** Where a knockback from `from` throws a player standing at p: `d` units straight away from it. */
export const thrownTo = (from: Point, d: number, p: Point): Point => {
  const r = dist(p, from);
  return r < 1e-6 ? p : addVec(p, [(p[0] - from[0]) / r, (p[1] - from[1]) / r], d);
};
/** Where a tether a player takes ends: at its player when they stand on its line (within its
    `onLineWithin`, between its portal and its rock), else at its rock. `at` is where its player stands,
    or undefined when they are not on the arena. */
export function takeTetherEnd(t: TakeTether, at: Point | undefined): Point {
  if (!at) return t.rock;
  const portal: Point = [t.portal.x, t.portal.y],
    d: Point = [t.rock[0] - portal[0], t.rock[1] - portal[1]],
    len = Math.hypot(d[0], d[1]),
    v: Point = [at[0] - portal[0], at[1] - portal[1]];
  const along = (v[0] * d[0] + v[1] * d[1]) / len,
    off = Math.abs(v[0] * d[1] - v[1] * d[0]) / len;
  return along >= 0 && along <= len && off <= t.onLineWithin ? at : t.rock;
}
/** A tether a player takes, turned with the arena. */
export const rotTakeTether = (t: TakeTether, quarterTurns: number): TakeTether => ({
  ...t,
  portal: rotOverlay(t.portal, quarterTurns),
  rock: rot(t.rock, quarterTurns),
});
/** The zone a step asks for: its fixed zone, or the zone built from the answers so far. A
    free-for-all spread (`Step.spread.freeForAll`) also cuts out a spread around every other player
    with a spot in the step's `party`. */
export function stepZone(step: Step, results: StepResult[]): Zone | undefined {
  const z = step.zoneFrom ? step.zoneFrom(results) : step.zone;
  return z && step.spread?.freeForAll ? clearOfOthers(z, step) : z;
}
/** Zone z with a circle of the step's spread radius cut out around each other player's spot. */
function clearOfOthers(z: Zone, step: Step): Zone {
  const r = step.spread?.r ?? 0;
  const holes: CircleZone[] = Object.values(step.party ?? {}).flatMap((p) => (Array.isArray(p) ? [{ c: p, r }] : []));
  if (!holes.length) return z;
  const fn = (p: Point): boolean => inZone(p, z) && holes.every((h) => dist(p, h.c) >= r);
  const center = zoneCenter(z),
    label = fn(center) ? center : (openNear(center, fn) ?? center);
  return "fn" in z ? { ...z, fn, label, holes: [...(z.holes ?? []), ...holes] } : { fn, label, show: [z], holes };
}
/** A spot near t where fn holds: the first one on rings going out from t, half a unit apart, each
    tried every 10 degrees from north. Null when there is none within 60 units. Quicker than
    nearestTo, for a spot that need not be the exact nearest. */
export function openNear(t: Point, fn: (p: Point) => boolean): Point | null {
  for (let r = 0.5; r <= 60; r += 0.5)
    for (let a = 0; a < 360; a += 10) {
      const p = polar(a, r, t);
      if (fn(p)) return p;
    }
  return null;
}
export const inArena = (p: Point): boolean => p[0] >= 0 && p[0] <= 100 && p[1] >= 0 && p[1] <= 100;

/** True for an overlay that hurts the players inside it. A soft lane only shows where something
    will hit, so it is not one. */
export const isAttack = (o: Overlay): boolean =>
  o.t === "aoe" ||
  o.t === "donut" ||
  o.t === "lineaoe" ||
  o.t === "band" ||
  o.t === "puddle" ||
  o.t === "poly" ||
  (o.t === "raidwide" && o.cover !== undefined) ||
  (o.t === "lane" && !o.soft);

/** The attacks that go off when a step hits: its `hits` when it names them, or else the attacks
    it reveals and cues. */
export const attacksOf = (step: Step): Overlay[] => (step.hits ?? [...(step.reveal ?? []), ...(step.cue ?? [])]).filter(isAttack);

/** True when p is inside the rectangle along the line from a to b, w units wide. Its ends are
    square, as the arena draws a line. */
function inLine(p: Point, a: Point, b: Point, w: number): boolean {
  const d: Point = [b[0] - a[0], b[1] - a[1]];
  const len = Math.hypot(d[0], d[1]);
  const v: Point = [p[0] - a[0], p[1] - a[1]];
  const along = (v[0] * d[0] + v[1] * d[1]) / len;
  const across = Math.abs(v[0] * d[1] - v[1] * d[0]) / len;
  return along > 0 && along < len && across < w / 2;
}

/** True when p is inside the polygon (the even-odd rule: count the edges a ray from p crosses). */
export function inPoly(p: Point, pts: readonly Point[]): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** True when the attack (or a lane's area) covers a player at p. A spot on its edge is outside. */
export function attackHits(o: Overlay, p: Point): boolean {
  switch (o.t) {
    case "aoe":
    case "puddle":
      return dist(p, [o.x, o.y]) < o.r;
    case "donut": {
      const d = dist(p, [o.x, o.y]);
      return d > o.r1 && d < o.r2;
    }
    case "lineaoe":
      return inLine(p, [o.x, o.y], [o.x2, o.y2], o.w ?? 1.3);
    case "band":
      return inLine(p, [o.x, o.y], [o.x2, o.y2], o.w);
    case "poly":
      return inPoly(p, o.pts);
    case "raidwide":
      return !o.cover || !inPoly(p, o.cover);
    case "lane":
      return p[0] > o.rect[0] && p[0] < o.rect[2] && p[1] > o.rect[1] && p[1] < o.rect[3];
    default:
      return false;
  }
}

/** Why a click at p is not correct, when its step can say (`Step.whyNot`): for example the attack
    that hits you there. p is on the arena as drawn, turned `quarterTurns` quarter turns, so it is turned back
    first. */
export const whyNotAt = (step: Step, results: StepResult[], p: Point, quarterTurns: number): string | undefined =>
  step.whyNot?.(rot(p, (4 - quarterTurns) % 4), results);
