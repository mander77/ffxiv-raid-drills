// What every builder of the shared mechanic library shares: what a builder gives a step, the
// correct areas it makes, and the check each one runs at build.
//
// A builder is named after a BossMod component (BossMod/Components/ in awgil/ffxiv_bossmod) and
// lives in the file named after BossMod's: `towers` in towers.ts, from Towers.cs. A fight gives a
// builder what is its own: the BossMod ability (its size), where the attack lands, and each
// role's spot, from its plan.ts. The builder makes the rest: the step's correct zone, what the
// arena shows on the click (`reveal`, and `revealOnSpot` for what lands on you), the attacks that must miss you (`hits`), and for a spread
// its `spread`. So the safety tests of a fight (answers, spread, reveal) hold by construction.
import type { CircleZone, Overlay, Point, PolyShape, RectZone, Step, Zone } from "../../types";
import { nearestTo } from "../areas";
import type { BossmodShape, standardAttacks } from "../attacks";
import { angOf, attackBox, attackHits, CENTER, dist, inArena, inPoly, leftOf, polar, unit } from "../geometry";

/** A fight's standard attacks, drawn to its arena (`standardAttacks(BOSSMOD_ARENA_HALF)`). A
    builder draws its attacks with them, so a size in yalms is to scale. */
export type Attacks = ReturnType<typeof standardAttacks>;

/** Where one attack lands: its place in arena units and, for a shape with a direction (a cone, a
    line), the way it points, in degrees clockwise from north. */
export interface Placed {
  at: Point;
  facing?: number;
}

/** What a builder gives a step. A fight spreads it into the step, beside the step's own text:
    `{ question, answer, ...towers(ATTACK, {...}) }`. */
// TS note: Pick<Step, "zone" | ...> is a type with only those fields of Step, and Required<...>
// makes each of them mandatory. The `&` joins it with the fields that stay optional.
export type StepPart = Required<Pick<Step, "zone" | "reveal" | "hits">> &
  Pick<Step, "cue" | "party" | "spread" | "revealOnSpot" | "bait" | "knock" | "leave" | "drop">;

/** What every builder takes besides its own fields. */
export interface Common {
  /** How far from the role's spot a click still counts, in arena units: the app's choice. Left
      out, the area runs as far as the attacks allow. 0 draws no area: the zone is the spot alone,
      for a step that keeps a zone of its own, and it costs nothing to build. */
  reach?: number;
  /** The other attacks of the same step that must miss you, from another builder's `hits`. They
      are cut out of the zone and added to `reveal` and `hits`. */
  also?: readonly Overlay[];
}

/** The radius of a circle ability in arena units. A stack, a spread and a tower are circles: any
    other shape fails here, as does one whose size BossMod does not state. */
export function radiusOf(attack: Attacks, ability: BossmodShape, builder: string): number {
  if (ability.shape !== "circle") throw new Error(`${builder}: the ability is a ${ability.shape}, not a circle`);
  return attack.yalms(ability.range);
}

/** A BossMod ability as its attack at one place. An ability with no shape to draw (a
    single-target hit, or a size BossMod does not state) fails here: no zone can be made from it. */
export function drawn(attack: Attacks, ability: BossmodShape, { at, facing = 0 }: Placed, builder: string): Overlay[] {
  if (ability.shape === "single-target" || ability.shape === "unknown")
    throw new Error(`${builder}: the ability has no shape to draw (${ability.shape})`);
  return attack.fromBossmod(ability, at, facing);
}

/** True at a point on the floor that none of the attacks hits. An area asks this thousands of
    times (areaAround), so each attack's box is worked out once, and a point outside an attack's
    box skips it: the same answer, sooner. */
export function missedBy(hits: readonly Overlay[]): (p: Point) => boolean {
  // Each box a little larger, so rounding never skips a hit.
  const boxes = hits.map((o) => {
    const box = attackBox(o);
    return box && [box[0] - BOX_PAD, box[1] - BOX_PAD, box[2] + BOX_PAD, box[3] + BOX_PAD];
  });
  return (p) => {
    if (!inArena(p)) return false;
    // A plain loop: this is the hottest code of a fight's build.
    for (let i = 0; i < hits.length; i++) {
      const box = boxes[i];
      if (box && (p[0] < box[0] || p[0] > box[2] || p[1] < box[1] || p[1] > box[3])) continue;
      if (attackHits(hits[i], p)) return false;
    }
    return true;
  };
}
/** How far past an attack's box a point is still asked of attackHits, so rounding never skips a
    hit: in arena units. */
const BOX_PAD = 1e-6;

/** How far out a ray is followed, in arena units: past every corner of a split arena. */
const FAR = 150;
/** The step along a ray, in arena units, before the edge is narrowed down. The app's choice. */
const RAY_STEP = 0.5;

/** How far the ray from c at `deg` runs while `open` holds, up to `reach`. */
function openAlong(c: Point, deg: number, open: (p: Point) => boolean, reach: number): number {
  let lo = 0;
  while (lo < reach && open(polar(deg, Math.min(lo + RAY_STEP, reach), c))) lo = Math.min(lo + RAY_STEP, reach);
  if (lo >= reach) return reach;
  // The edge is between lo and the next step: halve the gap until it is fine enough to draw.
  let hi = Math.min(lo + RAY_STEP, reach);
  for (let i = 0; i < 8; i++) {
    const mid = (lo + hi) / 2;
    if (open(polar(deg, mid, c))) lo = mid;
    else hi = mid;
  }
  return lo;
}

/** The correct area around a role's spot: every point you can walk to from the spot in a straight
    line without leaving the open ground, up to `reach` away. Drawn one ray per degree, so its
    outline follows the round edge of a spread or a tower. With nothing in the way, it is the
    circle of `reach` itself. */
export function areaAround(spot: Point, open: (p: Point) => boolean, reach = FAR): Zone {
  const ends = (): number[] => Array.from({ length: 360 }, (_x, deg) => openAlong(spot, deg, open, reach));
  const outlineOf = (lengths: number[]): Point[] => lengths.map((d, deg) => polar(deg, d, spot));
  if (reach < FAR) {
    // Whether the area is the plain circle of `reach` takes its rays, so they are cast now.
    const lengths = ends();
    if (lengths.every((d) => d >= reach)) return { c: spot, r: reach };
    const poly = outlineOf(lengths);
    return ruleArea(spot, open, () => poly);
  }
  // The rays cost most of a full fight's build, and the tests build hundreds of fights that never
  // read most of their zones: an area with no reach casts its rays the first time it is read.
  let poly: Point[] | undefined;
  return ruleArea(spot, open, () => {
    poly ??= outlineOf(ends());
    return poly;
  });
}

/** The rule zone of areaAround, from its outline. */
function ruleArea(spot: Point, open: (p: Point) => boolean, outline: () => Point[]): Zone {
  let show: PolyShape[] | undefined;
  return {
    // Between two rays the outline is a straight edge, so the rule also asks `open`: a sliver of
    // an attack between two rays is never correct.
    fn: (p) => dist(p, spot) < 1e-9 || (inRays(p, spot, outline()) && open(p)),
    label: spot,
    // TS note: `get show()` is a getter: reading zone.show runs it, like a C# property's get.
    get show() {
      show ??= [{ poly: outline() }];
      return show;
    },
  };
}

/** True when p is inside an outline drawn one ray per degree from `spot` (areaAround): the same
    answer as inPoly, but it looks only at the two rays p lies between, so the many calls a zone
    gets (placing the party in it, the tests) stay fast. */
function inRays(p: Point, spot: Point, poly: readonly Point[]): boolean {
  const along = angOf([p[0] - spot[0], p[1] - spot[1]]),
    deg = Math.floor(along);
  // On a ray itself, between two rays that have length, the outline is star-shaped around the
  // spot, so p is inside when it is nearer than that ray's end. (The party's spots around you all
  // lie on whole degrees.) At the end itself, or beside a ray of no length (a spot on the wall,
  // where the ray is part of the outline), inPoly answers, so the answer there is the same too.
  if (deg === along) {
    const out = (i: number): number => dist(poly[(i + 360) % 360], spot),
      past = dist(p, spot) - out(deg);
    return Math.abs(past) < ON_RAY || out(deg - 1) < ON_RAY || out(deg + 1) < ON_RAY ? inPoly(p, poly) : past < 0;
  }
  const a = poly[deg % 360],
    b = poly[(deg + 1) % 360];
  // p is inside when it is on the spot's side of the edge from a to b. A point on or next to the
  // edge asks inPoly, so the answer there is the same too.
  const side = (q: Point): number => (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]);
  const mine = side(p) * side(spot);
  return Math.abs(mine) < ON_EDGE ? inPoly(p, poly) : mine > 0;
}
/** How close to an outline's edge a point is asked of inPoly (a squared area, in arena units). */
const ON_EDGE = 1e-6;
/** How close to a ray's end a point on that ray is asked of inPoly, and how short a ray counts
    as none (in arena units). */
const ON_RAY = 1e-9;

/** How many points a round hole is drawn with. */
const ROUND = 72;

/** An attack as the shape it cuts out of the floor. */
function holeOf(o: Overlay): CircleZone | RectZone | PolyShape {
  const ring = (c: Point, r: number): Point[] => Array.from({ length: ROUND }, (_x, i) => polar((360 * i) / ROUND, r, c));
  switch (o.t) {
    case "aoe":
    case "puddle":
      return { c: [o.x, o.y], r: o.r };
    case "donut":
      return { poly: ring([o.x, o.y], o.r2), hole: ring([o.x, o.y], o.r1) };
    case "band": {
      const a: Point = [o.x, o.y],
        b: Point = [o.x2, o.y2],
        side = leftOf(unit([b[0] - a[0], b[1] - a[1]])),
        off = (p: Point, k: number): Point => [p[0] + (side[0] * k * o.w) / 2, p[1] + (side[1] * k * o.w) / 2];
      return { poly: [off(a, 1), off(b, 1), off(b, -1), off(a, -1)] };
    }
    case "poly":
      return { poly: o.pts };
    case "lane":
      return { rect: o.rect };
    default:
      throw new Error(`no builder cuts a ${o.t} out of the floor`);
  }
}

/** The floor of the arena, as its four corners. */
const FLOOR: Point[] = [
  [0, 0],
  [100, 0],
  [100, 100],
  [0, 100],
];

/** The correct area of a step with no spot of your own: all of the floor that the attacks miss.
    It is drawn as the floor with each attack cut out of it. Its shown spot is `spot`, or the open
    point nearest the arena's middle. */
export function floorBut(hits: readonly Overlay[], spot?: Point): Zone {
  const fn = missedBy(hits);
  const label = spot ?? (fn(CENTER) ? CENTER : nearestTo(CENTER, fn, 50));
  if (!label) throw new Error("the attacks leave no floor to stand on");
  return { fn, label, show: [{ poly: FLOOR }], holes: hits.map(holeOf) };
}

/** The spot a zone's marker goes to: a circle's or a rectangle's middle, a rule zone's label. */
const spotOf = (z: Zone): Point => ("fn" in z ? z.label : "c" in z ? z.c : [(z.rect[0] + z.rect[2]) / 2, (z.rect[1] + z.rect[3]) / 2]);

/** A builder's part, checked: its correct spot must be clear of every attack in `hits`. A spot a
    fight gives that stands in an attack fails here, at build, with the attack's place: no test
    has to find it later. */
export function checked(builder: string, part: StepPart): StepPart {
  const spot = spotOf(part.zone);
  const hit = part.hits.find((o) => attackHits(o, spot));
  if (hit)
    throw new Error(
      `${builder}: the spot (${spot[0].toFixed(1)}, ${spot[1].toFixed(1)}) is in an attack of its own step (${inWords(hit)})`,
    );
  return part;
}

/** An attack in a few words, for an error. */
function inWords(o: Overlay): string {
  const at = "x" in o && "y" in o ? ` at (${o.x.toFixed(1)}, ${o.y.toFixed(1)})` : "";
  return `${o.t}${at}`;
}
