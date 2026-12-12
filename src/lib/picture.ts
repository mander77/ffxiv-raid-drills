// The pieces every fight's Learn pictures draw: tags, player marks, order numbers, the party as
// lists of marks, answer previews, and a picture built from a step of a Practice drill. A fight's
// own attacks and sizes stay in its folder: what needs them takes them as a parameter.

import type {
  Boss,
  Drill,
  MarkOverlay,
  Overlay,
  Picture,
  Point,
  Preview,
  Reach,
  RectZone,
  Role,
  Scene,
  StepResult,
  Zone,
  ZoneShape,
} from "../types";
import { clearOf, setSpotsOf } from "./areas";
import { TARGET_R } from "./drawSizes";
import { CENTER, inZone, polar, zoneCenter } from "./geometry";
import { partyOf, ROLE_NAMES } from "./party";
import { partyNow, stackSpot } from "./partyRoute";
import { withSeed } from "./random";
import { stepZone } from "./scoring";

/* ---------- pieces ---------- */
export const tag = (x: number, y: number, s: string): Overlay => ({ t: "tag", x, y, text: s });
/** A player's mark at (x, y): it shows the role, in its job type's colour. */
export const mark = (x: number, y: number, label: Role): MarkOverlay => ({ t: "mark", x, y, label });
export const target = (p: Point): Overlay => ({ t: "target", x: p[0], y: p[1] });
/** An order number at p: when the piece there goes off, 1 first. */
export const orderMark = (p: Point, n: number | "?"): Overlay => ({ t: "order", x: p[0], y: p[1], n });
/** An order number on the edge of a circle of radius r at p: down and to its right, like a
    subscript, so it stays clear of a meteor marker (up and to the right) and of what is in the middle. */
export const orderOnEdge = (p: Point, r: number, n: number | "?"): Overlay => orderMark(polar(135, r, p), n);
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
// The order places the marks in a cluster or a ring, so it stays as the pictures were drawn:
// the melee before the healers, unlike ROLE_NAMES.
export const ALL: readonly Role[] = ["MT", "OT", "M1", "M2", "H1", "H2", "R1", "R2"];
export const TANKS = ALL.slice(0, 2),
  NONTANK = ALL.slice(2);
/** Each light party, in ROLE_NAMES order: the tank, the healer, the melee and the ranged. */
export const G1: readonly Role[] = ROLE_NAMES.filter((x) => partyOf(x).lp === 1),
  G2: readonly Role[] = ROLE_NAMES.filter((x) => partyOf(x).lp === 2);
/** Pairs: a support with a DPS. */
export const PAIRED: readonly Role[] = ["MT", "M1", "OT", "M2", "H1", "R1", "H2", "R2"];
/** Player marks packed in rows of `cols` around c: a stack. */
export function cluster(c: Point, who: readonly Role[] = ALL, cols = 4): Overlay[] {
  const rows = Math.ceil(who.length / cols),
    gap = 5.6;
  return who.map((l, i) => {
    const row = Math.floor(i / cols),
      n = Math.min(cols, who.length - row * cols);
    return mark(c[0] + ((i % cols) - (n - 1) / 2) * gap, c[1] + (row - (rows - 1) / 2) * gap, l);
  });
}
// TS note: `mark(...polar(a, r, c), l)` spreads the Point tuple into the x and y parameters.
// TypeScript allows it because it knows a Point has exactly two numbers.
/** Player marks on a ring of radius r around c, from angle a0, `step` degrees apart. */
export const ring = (who: readonly Role[], r: number, a0 = 0, step = 360 / who.length, c: Point = CENTER): Overlay[] =>
  who.map((l, i) => mark(...polar(a0 + i * step, r, c), l));
/** The pairs, two marks side by side at each spot. */
export const pairsAt = (spots: Point[]): Overlay[][] => spots.map((p, i) => cluster(p, PAIRED.slice(i * 2, i * 2 + 2), 2));
/** Where the player marks in a list stand. */
export const spotsOf = (os: Overlay[]): Point[] => os.flatMap((o): Point[] => (o.t === "mark" ? [[o.x, o.y]] : []));
/** A meteor marker on each player in a list of pieces. */
export const meteorMarks = (os: Overlay[]): Overlay[] => spotsOf(os).map(([x, y]): Overlay => ({ t: "meteorMark", x, y }));
/** Where your mark stands in a scene: the drill draws it for you. */
export function yourSpot(os: Overlay[], role: Role): Point {
  const m = os.find((o) => o.t === "mark" && o.label === role);
  if (m?.t !== "mark") throw new Error(`the scene has no mark for ${role}`);
  return [m.x, m.y];
}
/** Everyone else stacked with you at p. */
export const around = (role: Role, p: Point): Partial<Record<Role, Point>> =>
  Object.fromEntries(ROLE_NAMES.filter((x) => x !== role).map((x) => [x, stackSpot(x, p)]));

/* ---------- answer previews ---------- */
export const show = (pieces: Overlay[], zones: ZoneShape[] = []): Preview => ({ pieces, zones });
/** A preview with the attack it assumes drawn under it. */
export const hit = (p: Preview, attack: Overlay[]): Preview => ({ pieces: [...attack, ...p.pieces], zones: p.zones });
/** Your own mark. */
export const you = (role: Role, p: Point): Overlay => mark(p[0], p[1], role);
/** You at p, with that spot circled. */
export const youAt = (role: Role, p: Point, r = 5, more: Overlay[] = []): Preview => show([you(role, p), ...more], [circle(p, r)]);
/** You in zone z: at `p` when the zone has a best spot (see Step.stand), else at its shown spot. */
export const youIn = (role: Role, z: Zone, p?: Point): Preview => show([you(role, p ?? zoneCenter(z))], [z]);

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
  role: Role,
  v: string | null,
  k: number,
  opts: DrillPictureOptions,
): Picture & { zone: Zone; hits: Overlay[] } {
  const sc = drill.build(role, v),
    st = sc.steps[k];
  if (!st.zone) throw new Error(`${drill.id} step ${k} has no fixed zone`);
  // `hits` is what the step hits, without you, for previews that draw their own players.
  const hits = st.reveal ?? [];
  // A legacy drill's pictures keep the players it drew before the whole party came in: the
  // players with a start spot from the start, and those with a spot of their own after the
  // answer. The other pictures draw their own players.
  const legacy = opts.legacy;
  const start = !legacy ? [] : Object.entries(sc.party?.start ?? {}).map(([l, p]) => mark(p[0], p[1], l as Role));
  const placed = !legacy?.after
    ? []
    : Object.entries(st.party ?? {}).flatMap(([l, p]) =>
        p === "you" || l in (sc.party?.start ?? {}) ? [] : [mark(p[0], p[1], l as Role)],
      );
  // The other players after the step, from a build of its own with a fixed seed, so the picture is
  // the same every time. A drill's random parts move only the others.
  const seeded = withSeed(pictureSeed(drill.id), () => drill.build(role, v));
  // You stand in the middle of the correct area, or off the other players who stand there.
  const stz = st.zone;
  const mine = st.stand ?? clearOf(zoneCenter(stz), (q) => inZone(q, stz), setSpotsOf(seeded.steps[k]));
  const party = sceneParty(seeded, k, opts, mine);
  // The tethers a player takes, from their step until the hit that resolves them, from the same
  // build as the other players, so each one's player stands on its line.
  const takes = seeded.tethers?.take,
    resolve = seeded.tethers?.resolveStep;
  const take = takes && k >= (takes.fromStep ?? 0) && (resolve === undefined || k <= resolve) ? takes.lines : undefined;
  return {
    overlays: [...sc.overlays, ...start],
    boss: sc.boss ?? sc.bossByStep?.(k),
    split: sc.platforms !== undefined,
    after: [...hits, ...placed, you(role, mine)],
    answer: [st.zone],
    zone: st.zone,
    hits,
    party,
    ...(take ? { tethers: { take } } : {}),
  };
}

/** Where the other players stand once steps 0 to k of a scene are answered at their correct spots
    (`youStand` instead for step k, where a picture puts you somewhere else in the zone). */
export function sceneParty(sc: Scene, k: number, sizes: PartySizes, youStand?: Point): Partial<Record<Role, Point>> {
  const results: StepResult[] = [];
  sc.steps.slice(0, k + 1).forEach((st, j) => {
    const z = stepZone(st, results);
    if (!z) return;
    const p = j === k && youStand ? youStand : (st.stand ?? zoneCenter(z));
    results.push({ spot: p, correct: true, zone: z, drop: st.drop ? p : null });
  });
  return Object.fromEntries(partyNow(sc, 0, results, sizes.reach, sizes.rockR));
}
