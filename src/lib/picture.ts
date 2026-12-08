// The pieces every fight's Learn pictures draw: tags, player marks, order numbers, the party as
// lists of marks, answer previews, and a picture built from a step of a Practice drill. A fight's
// own attacks and sizes stay in its folder: what needs them takes them as a parameter.

import type {
  Boss,
  Drill,
  MarkJobType,
  Overlay,
  Picture,
  Point,
  Preview,
  Reach,
  RectZone,
  Scene,
  SlotName,
  StepResult,
  Zone,
  ZoneShape,
} from "../types";
import { TARGET_R } from "./drawSizes";
import { CENTER, polar, stepZone, zoneCenter } from "./geometry";
import { markJobType, partyOf, SLOT_NAMES } from "./party";
import { partyNow, stackedAt } from "./partyRoute";
import { withSeed } from "./random";

/* ---------- pieces ---------- */
/** A player in a list of marks: the label the mark shows, and its role colour. */
export type Who = [string, MarkJobType];
export const tag = (x: number, y: number, s: string): Overlay => ({ t: "tag", x, y, text: s });
export const mark = (x: number, y: number, l: string, r: MarkJobType): Overlay => ({ t: "mark", x, y, label: l, jobType: r });
export const target = (p: Point): Overlay => ({ t: "target", x: p[0], y: p[1] });
/** The point r units from c, a degrees clockwise from north. */
export const at = polar;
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
export const circle = (c: Point, r: number): ZoneShape => ({ c, r });
// TS note: the return type is RectZone, not the wider ZoneShape, so a rectangle can also go
// where only a Zone fits (youIn takes a Zone, and a polygon is not one).
export const rect = (x0: number, y0: number, x1: number, y1: number): RectZone => ({ rect: [x0, y0, x1, y1] });
/** A line of text on the map, for answers that are not a place. */
export const say = (text: string, y = 94): Overlay => tag(50, y, text);
/** The boss with no facing arrow. */
export const STILL: Boss = { x: 50, y: 50, f: null };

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
  who.map(([l, jobType], i) => mark(...at(a0 + i * step, r, c), l, jobType));
/** The pairs, two marks side by side at each spot. */
export const pairsAt = (spots: Point[]): Overlay[][] => spots.map((p, i) => cluster(p, PAIRED.slice(i * 2, i * 2 + 2), 2));
/** Where the role marks in a list stand. */
export const spotsOf = (os: Overlay[]): Point[] => os.flatMap((o): Point[] => (o.t === "mark" ? [[o.x, o.y]] : []));
/** A meteor marker on each player in a list of pieces. */
export const meteorMarks = (os: Overlay[]): Overlay[] => spotsOf(os).map(([x, y]): Overlay => ({ t: "meteorMark", x, y }));
/** Where your mark stands in a scene: the drill draws it for you. */
export function yourSpot(os: Overlay[], s: SlotName): Point {
  const m = os.find((o) => o.t === "mark" && o.label === s);
  if (m?.t !== "mark") throw new Error(`the scene has no mark for ${s}`);
  return [m.x, m.y];
}
/** Everyone else stacked with you at p. */
export const around = (s: SlotName, p: Point): Partial<Record<SlotName, Point>> =>
  Object.fromEntries(SLOT_NAMES.filter((x) => x !== s).map((x) => [x, stackedAt(x, p)]));

/* ---------- answer previews ---------- */
export const show = (pieces: Overlay[], zones: ZoneShape[] = []): Preview => ({ pieces, zones });
/** A preview with the attack it assumes drawn under it. */
export const hit = (p: Preview, attack: Overlay[]): Preview => ({ pieces: [...attack, ...p.pieces], zones: p.zones });
/** Your own mark. */
export const you = (s: SlotName, p: Point): Overlay => mark(p[0], p[1], s, markJobType(partyOf(s).jobType));
/** You at p, with that spot circled. */
export const youAt = (s: SlotName, p: Point, r = 5, more: Overlay[] = []): Preview => show([you(s, p), ...more], [circle(p, r)]);
/** You in zone z: at `p` when the zone has a best spot (see Step.stand), else at its shown spot. */
export const youIn = (s: SlotName, z: Zone, p?: Point): Preview => show([you(s, p ?? zoneCenter(z))], [z]);

/* ---------- a picture from a drill ---------- */
/** The fight's sizes the other players' routes need: the boss's reach, and the radius of a rock
    a stack forms behind (partyNow). */
export interface PartySizes {
  reach: Reach;
  rockR: number;
}

/** The seed of a picture's own build of its drill (drillPicture): the other players, and the
    tethers they take. A picture built under the same seed draws you on the same tethers. */
export const pictureSeed = (id: string): string => `picture ${id}`;

/** How drillPicture builds a picture: the fight's sizes, and `legacy` for a drill whose pictures
    still draw the players the drill drew before the whole party came in (from the start, and
    with `after` once the step is answered too). */
export interface DrillPictureOptions extends PartySizes {
  legacy?: { after: boolean };
}

/** Step k of a map drill as a picture: its floor, boss and pieces, then what it hits and its
    answer zone, with you on your spot (on top of the boss's ring, which can cover a close spot). */
export function drillPicture(
  drill: Drill,
  s: SlotName,
  v: string | null,
  k: number,
  opts: DrillPictureOptions,
): Picture & { zone: Zone; hits: Overlay[] } {
  const sc = drill.build(s, v),
    st = sc.steps[k];
  if (!st.zone) throw new Error(`${drill.id} step ${k} has no fixed zone`);
  // `hits` is what the step hits, without you, for previews that draw their own players.
  const hits = st.reveal ?? [];
  // A legacy drill's pictures keep the players it drew before the whole party came in: the
  // players with a start spot from the start, and those with a spot of their own after the
  // answer. The other pictures draw their own players.
  const legacy = opts.legacy;
  const start = !legacy
    ? []
    : Object.entries(sc.party?.start ?? {}).map(([l, p]) => mark(p[0], p[1], l, markJobType(partyOf(l as SlotName).jobType)));
  const placed = !legacy?.after
    ? []
    : Object.entries(st.party ?? {}).flatMap(([l, p]) =>
        p === "you" || l in (sc.party?.start ?? {}) ? [] : [mark(p[0], p[1], l, markJobType(partyOf(l as SlotName).jobType))],
      );
  // The other players after the step, from a build of its own with a fixed seed, so the picture is
  // the same every time. A drill's random parts move only the others.
  const seeded = withSeed(pictureSeed(drill.id), () => drill.build(s, v));
  const party = sceneParty(seeded, k, opts);
  // The tethers a player takes, from their step until the hit that resolves them, from the same
  // build as the other players, so each one's player stands on its line.
  const takes = seeded.tethers?.take,
    resolve = seeded.tethers?.resolve;
  const take = takes && k >= (takes.fromStep ?? 0) && (resolve === undefined || k <= resolve) ? takes.lines : undefined;
  return {
    overlays: [...sc.overlays, ...start],
    boss: sc.boss ?? sc.bossByStep?.(k),
    split: sc.platforms !== undefined,
    after: [...hits, ...placed, you(s, st.stand ?? zoneCenter(st.zone))],
    answer: [st.zone],
    zone: st.zone,
    hits,
    party,
    ...(take ? { tethers: { take } } : {}),
  };
}

/** Where the other players stand once steps 0 to k of a scene are answered at their correct spots
    (`youStand` instead for step k, where a picture puts you somewhere else in the zone). */
export function sceneParty(sc: Scene, k: number, sizes: PartySizes, youStand?: Point): Partial<Record<SlotName, Point>> {
  const results: StepResult[] = [];
  sc.steps.slice(0, k + 1).forEach((st, j) => {
    const z = stepZone(st, results);
    if (!z) return;
    const p = j === k && youStand ? youStand : (st.stand ?? zoneCenter(z));
    results.push({ spot: p, correct: true, zone: z, drop: st.drop ? p : null });
  });
  return Object.fromEntries(partyNow(sc, 0, results, sizes.reach, sizes.rockR));
}
