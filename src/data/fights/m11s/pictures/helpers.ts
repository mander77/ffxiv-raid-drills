// What the Learn pictures share: drawing helpers, the players, the attacks an answer assumes,
// and a picture built from a Practice drill step.

import { TARGET_R, WEAPON_BADGE_R } from "../../../../components/arena/sizes";
import { angOf, dist, polar, stepZone, zoneCenter } from "../../../../lib/geometry";
import { markRole, otherLightParty, partyOf, SLOT_NAMES } from "../../../../lib/party";
import { partyNow, stackedAt, withYouAt } from "../../../../lib/partyRoute";
import { withSeed } from "../../../../lib/random";
import { byLp } from "../../../../lib/slots";
import type {
  Boss,
  MarkRole,
  Overlay,
  Picture,
  Point,
  Preview,
  RectZone,
  Scene,
  SlotName,
  StepResult,
  Zone,
  ZoneShape,
} from "../../../../types";
import {
  ATTACK,
  COMET_R,
  gust,
  inYalms,
  proteanCone,
  REACH,
  raidwide,
  rawSteelBuster,
  rawSteelImpact,
  SPREAD_R,
  spreadHit,
  voidPuddle,
} from "../attacks";
import { DRILLS } from "../drills";
import { ECL_PORTAL } from "../mechanics/ecliptic";
import { BEHIND_ROCK } from "../mechanics/meteorain";
import { firstTowerEnd, homeSide, otherEnd, platformZone, SPLIT_TOWER, type SplitEnd, type SplitSide } from "../mechanics/split";
import { behind, FIRST_PUDDLE, nextPuddle } from "../mechanics/void";
import {
  AXE_SPREAD_SPOTS,
  AXE_TANKS,
  atAngle,
  buildJumpSet,
  CLOCK,
  type JumpWeapon,
  type JumpWeaponType,
  TORNADO_BAITS,
} from "../mechanics/weapons";

export type Who = [string, MarkRole];
export const tag = (x: number, y: number, s: string): Overlay => ({ t: "tag", x, y, text: s });
export const mark = (x: number, y: number, l: string, r: MarkRole): Overlay => ({ t: "mark", x, y, label: l, role: r });
export const target = (p: Point): Overlay => ({ t: "target", x: p[0], y: p[1] });
/** An order number at p: when the piece there goes off, 1 first. */
export const orderMark = (p: Point, n: number | "?"): Overlay => ({ t: "order", x: p[0], y: p[1], n });
/** An order number on the edge of a circle of radius r at p: down and to its right, like a
    subscript, so it stays clear of a meteor marker (up and to the right) and of what is in the middle. */
export const orderOnEdge = (p: Point, r: number, n: number | "?"): Overlay => orderMark(at(135, r, p), n);
/** An order number on the edge of a target circle at p. */
export const orderOnTarget = (p: Point, n: number | "?"): Overlay => orderOnEdge(p, TARGET_R, n);
export const guide = (a: Point, b: Point): Overlay => ({ t: "guide", x: a[0], y: a[1], x2: b[0], y2: b[1] });
/** A tether from its portal to a player. */
export const tether = (portal: Point, p: Point): Overlay => ({ t: "tether", x: portal[0], y: portal[1], x2: p[0], y2: p[1] });
/** An Ecliptic Stampede tether: no source gives its stretch distance, so it never shows as stretched. */
export const eclTether = (portal: Point, p: Point): Overlay => ({
  t: "tether",
  x: portal[0],
  y: portal[1],
  x2: p[0],
  y2: p[1],
  fixed: true,
});
/** The four Ecliptic Stampede tether portals, in the middle of each wall. */
export const eclPortals = (): Overlay[] =>
  Object.entries(ECL_PORTAL).map(([w, [x, y]]): Overlay => ({ t: "portal", x, y, vert: w === "north" || w === "south" }));
export const puddle = voidPuddle;
export const circle = (c: Point, r: number): ZoneShape => ({ c, r });
// TS note: the return type is RectZone, not the wider ZoneShape, so a rectangle can also go
// where only a Zone fits (youIn takes a Zone, and a polygon is not one).
export const rect = (x0: number, y0: number, x1: number, y1: number): RectZone => ({ rect: [x0, y0, x1, y1] });
/** The point r units from c, a degrees clockwise from north. */
export const at = polar;
/** A throw whose distance no source gives: one knockback arrow to the spot the picture chooses. */
export const thrown = ATTACK.thrown;
/** A line of text on the map, for answers that are not a place. */
export const say = (text: string, y = 94): Overlay => tag(50, y, text);
/** The boss with no facing arrow. */
export const STILL: Boss = { x: 50, y: 50, f: null };
export const CENTER: Point = [50, 50];

/* ---------- the party ---------- */
export const ALL: Who[] = [
  ["MT", "T"],
  ["OT", "T"],
  ["M1", "D"],
  ["M2", "D"],
  ["H1", "H"],
  ["H2", "H"],
  ["R1", "D"],
  ["R2", "D"],
];
export const TANKS = ALL.slice(0, 2),
  NONTANK = ALL.slice(2);
export const G1: Who[] = [
    ["MT", "T"],
    ["H1", "H"],
    ["M1", "D"],
    ["R1", "D"],
  ],
  G2: Who[] = [
    ["OT", "T"],
    ["H2", "H"],
    ["M2", "D"],
    ["R2", "D"],
  ];
/** Everyone but the healers, who are busy with their own markers. */
export const NO_HEALERS: Who[] = ALL.filter(([l]) => l[0] !== "H");
/** Pairs: a support with a DPS. */
export const PAIRED: Who[] = [
  ["MT", "T"],
  ["M1", "D"],
  ["OT", "T"],
  ["M2", "D"],
  ["H1", "H"],
  ["R1", "D"],
  ["H2", "H"],
  ["R2", "D"],
];
/** Role marks packed in rows of `cols` around c: a stack. */
export function cluster(c: Point, who: Who[] = ALL, cols = 4): Overlay[] {
  const rows = Math.ceil(who.length / cols),
    gap = 5.6;
  return who.map(([l, r], i) => {
    const row = Math.floor(i / cols),
      n = Math.min(cols, who.length - row * cols);
    return mark(c[0] + ((i % cols) - (n - 1) / 2) * gap, c[1] + (row - (rows - 1) / 2) * gap, l, r);
  });
}
// TS note: `mark(...at(a, r, c), l, role)` spreads the Point tuple into the x and y parameters.
// TypeScript allows it because it knows a Point has exactly two numbers.
/** Role marks on a ring of radius r around c, from angle a0, `step` degrees apart. */
export const ring = (who: Who[], r: number, a0 = 0, step = 360 / who.length, c: Point = CENTER): Overlay[] =>
  who.map(([l, role], i) => mark(...at(a0 + i * step, r, c), l, role));
/** Everyone on their clock spot, r units from c, for a boss facing f (degrees clockwise from north). */
export const clockRing = (r: number, c: Point = CENTER, f = 0): Overlay[] =>
  ALL.map(([l, role]) => mark(...at(f + CLOCK[l], r, c), l, role));
/** The pairs, two marks side by side at each spot. */
export const pairsAt = (spots: Point[]): Overlay[][] => spots.map((p, i) => cluster(p, PAIRED.slice(i * 2, i * 2 + 2), 2));

/* ---------- the boss attacks an answer assumes ---------- */
export const RAIDWIDE = raidwide();
/* Made-up attacks, drawn only in incorrect answers. They are not in the fight, so BossMod has no
   size for them: these sizes, in yalms, are the app's choice. The real sizes are in attacks.ts.
   `reach` is how far a made-up line or donut runs: past the arena's edge. */
export const FAKE = {
  buster: 2.8,
  platformBuster: 2.4,
  circle: 14,
  bigCircle: 16,
  smallCircle: 3.6,
  axeDonut: 7.2,
  voidDonut: 4.4,
  tripleDonut: 4.8,
  line: 4,
  reach: 60,
};
/** A made-up circle, r yalms. */
export const fakeCircle = (c: Point, r: number): Overlay => ATTACK.circle(c, r);
/** A made-up donut, safe within `inner` yalms of c. */
export const fakeDonut = (c: Point, inner: number): Overlay => ATTACK.donut(c, inner, FAKE.reach);
/** A made-up line from the boss in the middle through `to`. */
export const fakeLine = (to: Point): Overlay => ATTACK.line(CENTER, angOf([to[0] - CENTER[0], to[1] - CENTER[1]]), FAKE.reach, FAKE.line);
/** Where the role marks in a list stand. */
export const spotsOf = (os: Overlay[]): Point[] => os.flatMap((o): Point[] => (o.t === "mark" ? [[o.x, o.y]] : []));
/** A spread: one AoE on every player, a spread's size unless `hit` draws another. */
export const spreadHits = (os: Overlay[], hit = spreadHit): Overlay[] => spotsOf(os).map((p) => hit(p));
/** A stack: one AoE that the whole group shares, centered on the group, never smaller than the
    6-yalm stack. It grows to cover the group, `pad` units past the farthest player. */
export function stackHit(os: Overlay[], pad = 4.5): Overlay {
  const ps = spotsOf(os),
    c: Point = [ps.reduce((n, p) => n + p[0], 0) / ps.length, ps.reduce((n, p) => n + p[1], 0) / ps.length];
  return ATTACK.circle(c, inYalms(Math.max(SPREAD_R, Math.max(0, ...ps.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1]))) + pad)));
}
/** Proteans: a cone from `from` toward every player. */
export const proteans = (from: Point, os: Overlay[]): Overlay[] =>
  spotsOf(os).map((p) => proteanCone(from, angOf([p[0] - from[0], p[1] - from[1]])));

/** Powerful Gust from one tornado: its cones on its two baits. */
export function gustsFrom(t: Point): Overlay[] {
  const b = TORNADO_BAITS.find((x) => x.tornado[0] === t[0] && x.tornado[1] === t[1]);
  if (!b) throw new Error("no tornado at " + t.join(","));
  return [...gust(t, b.support), ...gust(t, b.dps)];
}

/* ---------- answer previews ---------- */
export const show = (pieces: Overlay[], zones: ZoneShape[] = []): Preview => ({ pieces, zones });
/** A preview with the attack it assumes drawn under it. */
export const hit = (p: Preview, attack: Overlay[]): Preview => ({ pieces: [...attack, ...p.pieces], zones: p.zones });
/** The fixed Comet spread marks, less your own: a melee's own mark is you. */
export const fixedMarksBut = (s: SlotName, marks: Overlay[]): Overlay[] => marks.filter((o) => !(o.t === "mark" && o.label === s));
/** Where a pair on a tank's Dance of Domination spot shows: a little in from waymark D or B, so
    the marks do not cover it. The app's choice; the correct area stays on the spot. */
export const pairDrawn = (p: Point): Point =>
  p[1] === 50 && p[0] < 30 ? [p[0] + 4.5, p[1]] : p[1] === 50 && p[0] > 70 ? [p[0] - 4.5, p[1]] : p;
/** Your spot at the boss's side on the Orbital Omen card: light party 1 west, light party 2 east. */
export const orbitalSide = (s: SlotName): Point => byLp(s, [36, 52], [64, 52]);
/** The example quadrant of the card on towers 2 and 3: your first tower's platform, at its other end. */
export const towers23Example = (s: SlotName): { side: SplitSide; end: SplitEnd } => ({
  side: homeSide(s),
  end: otherEnd(firstTowerEnd(s)),
});
/** The tethered player on an Arena Split example: your light party's tank, or for a tank, its ranged. */
export const tetheredMark = (s: SlotName, p: Point): Overlay =>
  partyOf(s).role === "Tank" ? mark(...p, byLp(s, "R1", "R2"), "D") : mark(...p, byLp(s, "MT", "OT"), "T");
/** Your own mark. */
export const you = (s: SlotName, p: Point): Overlay => mark(p[0], p[1], s, markRole(partyOf(s).role));
/** You at p, with that spot circled. */
export const youAt = (s: SlotName, p: Point, r = 5, more: Overlay[] = []): Preview => show([you(s, p), ...more], [circle(p, r)]);
/** You in zone z: at `p` when the zone has a best spot (see Step.stand), else at its shown spot. */
export const youIn = (s: SlotName, z: Zone, p?: Point): Preview => show([you(s, p ?? zoneCenter(z))], [z]);

/** The drills whose pictures still draw the players the drill drew before (see fromDrill): from
    the start, and for some after the answer too. */
export const LEGACY_MARKS: Record<string, { after: boolean }> = { "m-raw-axe": { after: true }, "m-raw-scythe": { after: true } };

/** The seed of a picture's own build of its drill (fromDrill): the other players, and the tethers
    they take. A picture built under the same seed draws you on the same tethers. */
export const pictureSeed = (id: string): string => `picture ${id}`;

/** One step of a map drill as a picture: its floor, boss and pieces, then what it hits and its
    answer zone, with you on your spot (on top of the boss's ring, which can cover a close spot). */
export function fromDrill(id: string, s: SlotName, v: string | null = null, k = 0): Picture & { zone: Zone; hits: Overlay[] } {
  const m = DRILLS.find((x) => x.id === id);
  if (!m) throw new Error("missing drill " + id);
  const sc = m.build(s, v),
    st = sc.steps[k];
  if (!st.z) throw new Error(id + " step " + k + " has no fixed zone");
  // `hits` is what the step hits, without you, for previews that draw their own players.
  const hits = st.reveal ?? [];
  // Raw Steel Trophy's pictures keep the players its drill drew before the whole party came in:
  // the players with a start spot from the start, and those with a spot of their own after the
  // answer. The other pictures draw their own players.
  const legacy = LEGACY_MARKS[id];
  const start = !legacy
    ? []
    : Object.entries(sc.party?.start ?? {}).map(([l, p]) => mark(p[0], p[1], l, markRole(partyOf(l as SlotName).role)));
  const placed = !legacy?.after
    ? []
    : Object.entries(st.party ?? {}).flatMap(([l, p]) =>
        p === "you" || l in (sc.party?.start ?? {}) ? [] : [mark(p[0], p[1], l, markRole(partyOf(l as SlotName).role))],
      );
  // The other players after the step, from a build of its own with a fixed seed, so the picture is
  // the same every time. A drill's random parts move only the others.
  const seeded = withSeed(pictureSeed(id), () => m.build(s, v));
  const party = sceneParty(seeded, k);
  // The tethers a player takes, from their step until the hit that resolves them, from the same
  // build as the other players, so each one's player stands on its line.
  const takes = seeded.takeTethers,
    resolve = seeded.tethersResolve;
  const takeTethers = takes && k >= (takes.from ?? 0) && (resolve === undefined || k <= resolve) ? takes.lines : undefined;
  return {
    overlays: [...sc.overlays, ...start],
    boss: sc.boss ?? sc.bossAt?.(k),
    split: sc.platforms !== undefined,
    after: [...hits, ...placed, you(s, st.stand ?? zoneCenter(st.z))],
    answer: [st.z],
    zone: st.z,
    hits,
    party,
    takeTethers,
  };
}

/** Where the other players stand once steps 0 to k of a scene are answered at their correct spots
    (`youAt` instead for step k, where a picture puts you somewhere else in the zone). */
export function sceneParty(sc: Scene, k: number, youAt?: Point): Partial<Record<SlotName, Point>> {
  const results: StepResult[] = [];
  sc.steps.slice(0, k + 1).forEach((st, j) => {
    const z = stepZone(st, results);
    if (!z) return;
    const p = j === k && youAt ? youAt : (st.stand ?? zoneCenter(z));
    results.push({ p, correct: true, z, drop: st.drop ? p : null });
  });
  return Object.fromEntries(partyNow(sc, 0, results, REACH, COMET_R));
}
/** Everyone else stacked with you at p. */
export const around = (s: SlotName, p: Point): Partial<Record<SlotName, Point>> =>
  Object.fromEntries(SLOT_NAMES.filter((x) => x !== s).map((x) => [x, stackedAt(x, p)]));
/** The other players for one weapon, from the jump set's own step. */
export function jumpParty(s: SlotName, type: JumpWeaponType, a: number): Partial<Record<SlotName, Point>> {
  const st = buildJumpSet(s, [{ a, p: atAngle(a), type }]).steps[0],
    me = st.stand ?? (st.z ? zoneCenter(st.z) : CENTER);
  const stack = withYouAt(st, { p: me, z: st.z });
  return Object.fromEntries(Object.entries(st.party ?? {}).map(([x, p]) => [x, p === "you" ? (stack.get(x as SlotName) ?? me) : p]));
}

/** The boss jumps from the middle to one weapon. `zone` is your spot, `zoneOther` the spot of the
    same role in the other light party,
    and `hits` what the weapon really does. The question names the weapon, so its name tag is
    left out: the boss stands on it anyway. */
export function jump(s: SlotName, type: JumpWeaponType, a: number) {
  const W: JumpWeapon[] = [{ a, p: atAngle(a), type }],
    R = buildJumpSet(s, W),
    st = R.steps[0],
    b = R.states[1],
    st2 = buildJumpSet(otherLightParty(s), W).steps[0];
  if (!st.z || !st2.z) throw new Error("a weapon step has no zone");
  // The answer shows you on your spot, on top of the boss's ring: a close spot is under it.
  const fig: Picture = {
    overlays: [guide(CENTER, [b.x, b.y]), ...R.overlays.filter((o) => o.t !== "tag")],
    boss: b,
    after: [...(st.reveal ?? []), you(s, st.stand ?? zoneCenter(st.z))],
    answer: [st.z],
  };
  return { fig, b, at: [b.x, b.y] as Point, zone: st.z, zoneOther: st2.z, hits: st.reveal ?? [], stand: st.stand, standOther: st2.stand };
}

// TS note: Array<[number, JumpWeaponType]> is an array of pairs. Each `[a, type]` in map() unpacks
// one pair, so the code reads like the data.
export const weapons = (list: Array<[number, JumpWeaponType]>): JumpWeapon[] =>
  list.map(([a, type]): JumpWeapon => ({ a, p: atAngle(a), type }));
/** A second-set weapon, turned `turn` degrees away from lying square across the line to the boss. */
/** An order number on the edge of weapon w's icon: its place in the order, or "?". */
export const numAt = (w: JumpWeapon, n: number | "?"): Overlay => orderOnEdge(w.p, WEAPON_BADGE_R, n);
/** The boss's jumps, from the middle through the given spots in turn. */
export const path = (spots: Point[]): Overlay[] => spots.map((p, i) => guide(i ? spots[i - 1] : CENTER, p));
/** Order labels on weapons, given as places in W (order[0] goes first), and his jumps in that order. */
export const inOrder = (W: JumpWeapon[], order: number[]): Overlay[] => [
  ...path(order.map((i) => W[i].p)),
  ...order.map((i, n) => numAt(W[i], n + 1)),
];

/* Ultimate Trophy Weapons, clockwise: the first spawns south and slightly west, the last north. */
export const ULT: Array<[number, JumpWeaponType]> = [
  [200, "sword"],
  [315, "axe"],
  [90, "scythe"],
  [180, "axe"],
  [270, "sword"],
  [0, "scythe"],
];
export const ultSet = (s: SlotName) => buildJumpSet(s, weapons(ULT));
/** The pieces of the weapons whose spawn index passes `keep`, with their order numbers. */
export function ultPart(s: SlotName, keep: (i: number) => boolean): Overlay[] {
  const R = ultSet(s);
  return [...R.overlays.filter((o) => o.spawn != null && keep(o.spawn)), ...R.W.map((w, i) => numAt(w, i + 1)).filter((_o, i) => keep(i))];
}
/** Order numbers for weapon spots with no weapon drawn yet ([angle, number] pairs), each where a
    weapon's number would sit, and the boss's jumps through those spots after the first weapon
    (south, slightly west). */
export const spotTags = (list: Array<[number, number | "?"]>, jumps = true): Overlay[] => [
  ...(jumps ? path([atAngle(200), ...list.map(([a]) => atAngle(a))]).slice(1) : []),
  ...list.map(([a, n]) => orderOnEdge(atAngle(a), WEAPON_BADGE_R, n)),
];

/* Void Stardust: the three puddles at their usual spots, north of the boss and clockwise. The
   drill's own rule (nextPuddle) places the second and third, so the sizes always agree. */
export const asDrops = (ps: Point[]): StepResult[] => ps.map((p) => ({ p, correct: true, z: { c: p, r: 5 }, drop: p }));
export const PUDDLES: Point[] = [1, 2].reduce((ps: Point[]) => [...ps, zoneCenter(nextPuddle(asDrops(ps)))], [FIRST_PUDDLE]);
export const PUDDLE_PIECES = PUDDLES.map((p) => puddle(p));
export const VOID_RESULTS = asDrops(PUDDLES);
/** The party stacked one more step clockwise, just past the third puddle, in max melee: the
    drill's stack spot for these puddles (nextPuddle), moved up a unit so the marks clear waymark C. */
export const STACK_SPOT: Point = [48, 66];
export const stackedMarks = cluster(STACK_SPOT, ALL);
/** Where a role stands in that stack. */
export const inStack = (l: string): Point => {
  const i = ALL.findIndex((w) => w[0] === l),
    m = stackedMarks[i];
  return m.t === "mark" ? [m.x, m.y] : STACK_SPOT;
};
/** Pair spots at the four cardinals, just outside the waymarks. */
export const GAPS: Point[] = [
  [50, 15],
  [86, 50],
  [50, 85],
  [14, 50],
];

/* Void Stardust (Second Time): the boss stays on the third weapon of the second set. Here he
   jumped from NW to NE, so he faces east. The drill (voidAgain) places the puddles, the spread
   and the stack, so the pictures always agree with it. */
export const VOID_2_BOSS: Boss = { x: atAngle(45)[0], y: atAngle(45)[1], f: 90 };
export const VOID_2_AT: Point = [VOID_2_BOSS.x, VOID_2_BOSS.y];
/** His jump onto the third weapon. */
export const VOID_2_JUMP = guide(atAngle(315), VOID_2_AT);
/** The first three steps of a Void Stardust scene, each puddle where the drill puts it. */
export const puddlesOf = (sc: Scene): Point[] => {
  const ps: Point[] = [];
  for (const i of [0, 1, 2]) {
    const z = stepZone(sc.steps[i], asDrops(ps));
    if (!z) throw new Error("a puddle step has no zone");
    ps.push(zoneCenter(z));
  }
  return ps;
};
/** Spots just outside his hitbox, north of him and directly in front of him: incorrect first puddles. */
export const VOID_2_OUT = dist(behind(VOID_2_BOSS), VOID_2_AT);
export const VOID_2_NORTH: Point = [VOID_2_AT[0], VOID_2_AT[1] - VOID_2_OUT],
  VOID_2_FRONT: Point = at(90, VOID_2_OUT, VOID_2_AT);
/** How far a puddle's number sits in from its middle, toward the boss, so it stays clear of
    waymark A. The app's choice. */
export const NUMBER_IN = 4;
/** Numbered puddles around the boss. */
export const numbered = (ps: Point[]): Overlay[] =>
  ps.flatMap((p, i) => {
    const n = at(angOf([VOID_2_AT[0] - p[0], VOID_2_AT[1] - p[1]]), NUMBER_IN, p);
    return [puddle(p), orderMark(n, i + 1)];
  });

/* Arena Split: the platforms (PLATFORM_X, from BossMod) and the four towers. */
export const WEST = platformZone("west"),
  EAST = platformZone("east");
/** A platform from y0 to y1. */
export const platformPart = (x: readonly [number, number], y0: number, y1: number): RectZone => rect(x[0], y0, x[1], y1);
export const TOWER_NW = SPLIT_TOWER.west.north,
  TOWER_NE = SPLIT_TOWER.east.north,
  TOWER_SW = SPLIT_TOWER.west.south,
  TOWER_SE = SPLIT_TOWER.east.south;
/** Where your mark stands in a scene: the drill draws it for you. */
export function yourSpot(os: Overlay[], s: SlotName): Point {
  const m = os.find((o) => o.t === "mark" && o.label === s);
  if (m?.t !== "mark") throw new Error("the scene has no mark for " + s);
  return [m.x, m.y];
}
let healerMeteors: Point[] | undefined;
/** Meteorain: where H1 and H2 drop their meteors (the second set), from the drill. Building the
    drill takes a while, and only two Learn pictures need it, so it is built the first time. */
export function healerMeteorsOf(): Point[] {
  healerMeteors ??= (["H1", "H2"] as const).map((h) => zoneCenter(fromDrill("m-meteor-2", h, null, 1).zone));
  return healerMeteors;
}
/** Where the party stacks behind the NE rock to break it (the second and fourth Line Stacks). */
export const NE_STACK: Point = polar(45, BEHIND_ROCK);
/** A meteor marker on each player in a list of pieces. */
export const meteorMarks = (os: Overlay[]): Overlay[] => spotsOf(os).map(([x, y]): Overlay => ({ t: "meteorMark", x, y }));

/* Raw Steel Trophy: where the tanks and the party stand for each weapon. */
export const TANKS_APART = [mark(37, 36, "MT", "T"), mark(63, 36, "OT", "T")];
export const TANKS_TOGETHER = [mark(AXE_TANKS[0] - 3, AXE_TANKS[1], "MT", "T"), mark(AXE_TANKS[0] + 3, AXE_TANKS[1], "OT", "T")];
/** The axe spread: each of the six at their wtfdig spot (see mechanics/weapons.ts). */
export const AXE_SPREAD = NONTANK.map(([l, r]) => mark(...AXE_SPREAD_SPOTS[l], l, r));
/** The axe: the tanks share one buster, and the other six spread. */
export const AXE_HITS = [rawSteelBuster(AXE_TANKS), ...spreadHits(AXE_SPREAD, rawSteelImpact)];
