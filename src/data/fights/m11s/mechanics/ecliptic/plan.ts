// Ecliptic Stampede: the puddle spots, the towers, corners and portals, who is marked, who soaks
// and who is tethered, where everyone stands, and the random rolls.

import { addVec, CENTER, dist, polar, unit } from "../../../../../lib/geometry";
import { partyBy, ROLE_NAMES } from "../../../../../lib/party";
import { stackSpot } from "../../../../../lib/partyRoute";
import { pickOne, shuffle } from "../../../../../lib/random";
import { assertEveryKey } from "../../../../../lib/roles";
import type { CircleZone, PartySpot, PartySpots, Point, RectZone, Role } from "../../../../../types";
import { HITBOX } from "../../attacks";

/* Ecliptic Stampede: where the two marked players drop their six fire puddles, in the order they
   drop them (Hector's M11S guide video, 19:06 to 20:15). The north one starts on the north wall
   in line with B and drops four puddles walking west along it; the south one starts on the south
   wall in line with D and walks east. Then each steps in from the wall and drops two more in the
   gaps between the wall puddles, walking back, so the corners stay clear. The spots are the
   app's choice: the wall puddles read from the video, 15 units (6 yalms) apart, more than a
   puddle's 5 yalms. The inner row is 13 units from the wall, just clear of the wall puddles,
   and close enough to the middle to keep the middle of each tower clear (ECL_SOAK_R).
   These spots are for the proximity AoEs NW and SE, as in the video. With them NE and SW, the
   safe corners are NW and SE, and every spot is mirrored east to west (the owner's choice: no
   source shows that pull): the north one starts in line with D and walks east. */
export type EclWall = "north" | "south";
const WALL_SPOTS_NW_SE: Record<EclWall, Point[]> = {
  north: [
    [75, 5],
    [60, 5],
    [45, 5],
    [30, 5],
    [43.5, 18],
    [56.5, 18],
  ],
  south: [
    [25, 95],
    [40, 95],
    [55, 95],
    [70, 95],
    [56.5, 82],
    [43.5, 82],
  ],
};
/** Where the two Mammoth Meteor proximity AoEs land: two opposite intercards (cactbot's
    "R11S Mammoth Meteor"). */
export type EclMeteors = "nw-se" | "ne-sw";
export const ECL_METEORS: readonly EclMeteors[] = ["nw-se", "ne-sw"];
/** Your puddles' six spots along your wall, in the order you drop them. */
export const wallSpots = (wall: EclWall, m: EclMeteors): Point[] =>
  WALL_SPOTS_NW_SE[wall].map(([x, y]): Point => (m === "nw-se" ? [x, y] : [100 - x, y]));
/** Where you wait by the boss after your puddles, while the others soak the towers: NW of him
    from the north wall, NE from the south wall, 5 units out. The four tether lines leave only
    about 8 units around the middle clear, so the whole circle stays inside that (the owner's
    choice; the spot is the app's). */
export const ECL_WAIT: Record<EclWall, CircleZone> = { north: { c: polar(315, 5), r: 3.5 }, south: { c: polar(45, 5), r: 3.5 } };
/** Where a marked player baits Four-way Fireball, by the boss: NW from the north wall, NE from the
    south wall, further out than the wait spot. The app's choice. */
export const FOUR_WAY_NEAR: Record<EclWall, CircleZone> = { north: { c: [43, 43], r: 5.5 }, south: { c: [57, 43], r: 5.5 } };
/** The middle of an Ecliptic tower: where a two-player tower's healer or ranged stands, dead
    center, so its tether goes to them. No fire puddle may reach into it. A whole tower cannot
    stay clear: a puddle and a tower are 22.5 units across together, and the six puddles leave no
    room for that. The app's choice (the owner's OK). */
export const ECL_SOAK_R = 4;
/** The arena's four corners, by name. A player with no Ecliptic puddles stretches their tether
    to one of them. */
export type EclCorner = "ne" | "se" | "sw" | "nw";
/** The corners clockwise from A (north). The Ecliptic towers stand on the same intercards, so
    this is also the towers' clockwise order from A. */
export const ECL_CORNERS: readonly EclCorner[] = ["ne", "se", "sw", "nw"];
/** A corner's direction from the boss, in degrees clockwise from north. */
export const CORNER_DEG: Record<EclCorner, number> = { ne: 45, se: 135, sw: 225, nw: 315 };
/** The Ecliptic tower on each intercard. */
export const ECL_TOWER_AT: Record<EclCorner, Point> = { ne: [72, 28], se: [72, 72], sw: [28, 72], nw: [28, 28] };
/** The Ecliptic towers in the Learn card's example: tank towers NE and SE, two-player towers NW
    and SW. The spots change from pull to pull; these are the app's example. */
export const ECL_TOWERS: Point[] = [ECL_TOWER_AT.ne, ECL_TOWER_AT.se, ECL_TOWER_AT.nw, ECL_TOWER_AT.sw];
export type Wall = "north" | "east" | "south" | "west";
/** The Ecliptic tether portals: one just inside the middle of each wall (Hector's Fixed Stampede
    mini-guide, 1:46). Drawn inside the edge, as Orbital Omen's portals are; the app's choice. */
export const ECL_PORTAL: Record<Wall, Point> = { north: [50, 2.6], east: [97.4, 50], south: [50, 97.4], west: [2.6, 50] };
/** Where your tether comes from when you stretch it to each corner: go to the wall opposite your
    portal, then clockwise to the corner (the mini-guide, 2:15). A north portal sends you SW. */
export const PORTAL_FOR: Record<EclCorner, Wall> = { sw: "north", nw: "east", ne: "south", se: "west" };
export const OPPOSITE: Record<Wall, Wall> = { north: "south", east: "west", south: "north", west: "east" };
/** Where a tether is stretched: a box in the corner, 15 units each way, and the spot the moving
    marker goes to. The app's choice. */
export const CORNER_BOX: Record<EclCorner, RectZone> = {
  ne: { rect: [85, 0, 100, 15] },
  se: { rect: [85, 85, 100, 100] },
  sw: { rect: [0, 85, 15, 100] },
  nw: { rect: [0, 0, 15, 15] },
};
export const CORNER_STAND: Record<EclCorner, Point> = { ne: [95, 5], se: [95, 95], sw: [5, 95], nw: [5, 5] };
/** A corner at random, for a Practice try with no puddles. */
export const randomCorner = (): EclCorner => pickOne(ECL_CORNERS);
/** Where your Ecliptic Stampede ends: your puddles' wall, or the corner your tether ends in. */
export type EclPlace = EclWall | EclCorner;
export const isEclCorner = (p: EclPlace): p is EclCorner => ECL_CORNERS.some((c) => c === p);
/** Where every player, you too, stands as the tether lines go off: the start of the fireballs.
    You start where the towers and tethers left you, not back at the rest formation. */
export const eclEnds = (plan: EclPlan): Partial<Record<Role, Point>> => Object.fromEntries(ROLE_NAMES.map((x) => [x, eclEnd(plan, x)]));
/** A fireball drill's try: your place ("none" rolls a corner), the proximity AoEs that left your
    puddles where they are, and who did what. */
export function eclFireTry(role: EclBaiter, v: string | null): [EclPlace, EclMeteors, EclPlan] {
  const wall = variantWall(v);
  const place = wall === "none" ? randomCorner() : wall,
    start = randomStart(role, wall);
  const partner = start.partner ?? shuffle(BAITERS.filter((w) => w !== role))[0];
  const marked: [EclBaiter, EclBaiter] = start.partner
    ? [role, partner]
    : (BAITERS.filter((w) => w !== role && w !== partner) as [EclBaiter, EclBaiter]);
  return [place, start.meteors, eclPlan(role, marked, start.meteors, isEclCorner(place) ? place : undefined)];
}
/* The fireballs: where each player stands. Four-way (Hector's video, 21:10): the four inner
   players on the edge of his hitbox, on their intercards (the north wall's NW, the south wall's
   NE, M1 SW, M2 SE), and the tethered ones farther out on their corner's intercard. Two-way: two
   Line Stacks, east and west (wtfdig): M1 baits the west one on his hitbox and M2 the east one,
   on the east-west line, since BossMod aims each line at its melee (owner, December 13),
   the north wall's player behind M1 and the south wall's behind M2, and the tethered ones
   farther out on their corner's side. Where in a Line Stack each one stands, so every mark shows,
   is the app's choice. */
export function fireballParty(plan: EclPlan, four: boolean): PartySpots {
  return partyBy(plan.role, (x) => fireballSpot(plan, x, four));
}
/** Where one player stands for a fireball (fireballParty). */
export function fireballSpot(plan: EclPlan, x: Role, four: boolean): Point {
  {
    const c = cornerOf(plan, x);
    if (four) {
      if (c) return polar(CORNER_DEG[c], 24);
      return x === plan.north
        ? FOUR_WAY_NEAR.north.c
        : x === plan.south
          ? FOUR_WAY_NEAR.south.c
          : polar(x === "M1" ? 225 : 135, dist(FOUR_WAY_NEAR.north.c, CENTER));
    }
    if (c) return [50 + (c === "ne" || c === "se" ? 1 : -1) * TWO_WAY_TETHERED[2], c === "ne" || c === "nw" ? 45 : 55];
    if (x === plan.north || x === plan.south) return [50 + (x === plan.south ? 1 : -1) * TWO_WAY_MARKED[2], 50];
    return [50 + (x === "M2" ? 1 : -1) * HITBOX, 50];
  }
}
/** The player tethered to a corner, if any: `plan.corners` by corner. */
export const tetheredAt = (plan: EclPlan, c: EclCorner): Role => plan.corners[c];
/** Where the healers and ranged start, out on the intercards to bait the markers (wtfdig). */
export const ECL_START: Record<EclBaiter, Point> = { H1: [25, 74], H2: [75, 74], R1: [25, 25], R2: [75, 25] };

/** The healers and ranged: they stay out to bait the markers, and two of them get one. */
export type EclBaiter = "H1" | "H2" | "R1" | "R2";
export const BAITERS: readonly EclBaiter[] = ["H1", "H2", "R1", "R2"];
/** Your role as a baiter. The Ecliptic drills below are a baiter's; a tank or a melee has its own
    (meleeEclScene), so any other role here is a bug. */
export function eclBaiter(role: Role): EclBaiter {
  const b = BAITERS.find((w) => w === role);
  if (!b) throw new Error(`${role} does not bait the Ecliptic markers`);
  return b;
}
/** The corner each of them baits from (wtfdig). */
export const START_CORNER: Record<EclBaiter, EclCorner> = { H1: "sw", H2: "se", R1: "nw", R2: "ne" };
export const isNorth = (c: EclCorner): boolean => c === "ne" || c === "nw";
export const meteorCorners = (m: EclMeteors): readonly EclCorner[] => (m === "nw-se" ? ["nw", "se"] : ["ne", "sw"]);
/** Where a proximity AoE lands in its corner. The app's choice: the source gives only the intercard. */
export const METEOR_AT: Record<EclCorner, Point> = { ne: [88, 12], se: [88, 88], sw: [12, 88], nw: [12, 12] };
/** The marked player who takes the north wall. Each takes the safe corner on their own side
    (Hector's guide, 18:30: with a ranged and a healer, the ranged goes north). Both on one side?
    The one closer to the proximity AoE, in the corner where it lands, crosses (wtfdig). */
function northOf(a: EclBaiter, b: EclBaiter, m: EclMeteors): EclBaiter {
  const [ca, cb] = [START_CORNER[a], START_CORNER[b]];
  if (isNorth(ca) !== isNorth(cb)) return isNorth(ca) ? a : b;
  const aCrosses = meteorCorners(m).includes(ca);
  // On the north side, the one who stays takes the north wall; on the south side, the one who crosses does.
  return isNorth(ca) === aCrosses ? b : a;
}

/** How Ecliptic Stampede starts for you: where the proximity AoEs land, and who is marked with
    you (null: you are not marked). */
export interface EclStart {
  meteors: EclMeteors;
  partner: EclBaiter | null;
}
/** Every way it can start for you, all equally likely. Two of the four healers and ranged are
    marked, so you are marked in half of them, with each of the other three as often. */
export function eclStarts(role: EclBaiter): EclStart[] {
  const others = BAITERS.filter((w) => w !== role);
  return ECL_METEORS.flatMap((meteors) => [
    ...others.map((): EclStart => ({ meteors, partner: null })),
    ...others.map((partner): EclStart => ({ meteors, partner })),
  ]);
}
/** Your puddles' wall in that start, or "none" when you are not marked. */
export function eclWallOf(role: EclBaiter, e: EclStart): EclWall | "none" {
  if (!e.partner) return "none";
  return northOf(role, e.partner, e.meteors) === role ? "north" : "south";
}
/** A start at random that gives you this wall (a Practice try). */
export function randomStart(role: EclBaiter, wall: EclWall | "none"): EclStart {
  const fits = eclStarts(role).filter((e) => eclWallOf(role, e) === wall);
  return pickOne(fits);
}
/** A Practice variant as a wall: "north", "south" or "none". */
const variantWall = (v: string | null): EclWall | "none" => (v === "north" || v === "south" ? v : "none");

/** Who does what in Ecliptic Stampede: the marked players on the north and south walls, and the
    player who stretches a tether to each corner (the tanks and the two healers or ranged in the
    middle). `role` is the player the plan is drawn for. */
export interface EclPlan {
  role: Role;
  north: EclBaiter;
  south: EclBaiter;
  corners: Record<EclCorner, Role>;
}
/** The plan for a start with these two marked. You stretch to `yours` when you are tethered; the
    other tethers go to the other corners at random (each portal is random). */
export function eclPlan(role: Role, marked: readonly [EclBaiter, EclBaiter], meteors: EclMeteors, yours?: EclCorner): EclPlan {
  const north = northOf(marked[0], marked[1], meteors),
    south = marked[0] === north ? marked[1] : marked[0];
  const tethered = shuffle(([["MT", "OT"], BAITERS.filter((w) => !marked.includes(w))] as Role[][]).flat().filter((x) => x !== role));
  const corners: Partial<Record<EclCorner, Role>> = {};
  if (yours) corners[yours] = role;
  ECL_CORNERS.filter((c) => c !== yours).forEach((c, i) => {
    corners[c] = tethered[i];
  });
  assertEveryKey(ECL_CORNERS, corners);
  return { role, north, south, corners };
}
/** A plan for a fireball drill that only knows your place: the first partner who gives you your
    wall, or for a corner, the other two healers or ranged after the first one marked. */
export function eclPlanFor(role: EclBaiter, place: EclPlace, meteors: EclMeteors): EclPlan {
  const others = BAITERS.filter((w) => w !== role);
  if (isEclCorner(place)) return eclPlan(role, [others[1], others[2]], meteors, place);
  const partner = others.find((w) => eclWallOf(role, { meteors, partner: w }) === place) ?? others[0];
  return eclPlan(role, [role, partner], meteors);
}
/** The two healers or ranged in the middle: not marked. */
const eclMiddle = (plan: EclPlan): EclBaiter[] => BAITERS.filter((w) => w !== plan.north && w !== plan.south);
/** The corner a player stretches their tether to, if they have one. */
const cornerOf = (plan: EclPlan, x: Role): EclCorner | undefined => ECL_CORNERS.find((c) => plan.corners[c] === x);
/** Under the boss, with the others there. */
export const underBoss = (x: Role): Point => stackSpot(x, CENTER);
/** How far a melee's tower edge spot is from the tower's middle, in units. The app's choice: far
    enough that the melee's mark does not touch the mark of the player dead center (owner). */
const EDGE_IN = 6.5;
/** Where a melee soaks a two-player tower: on its edge toward the boss, EDGE_IN from its middle
    (wtfdig: "stand on edge of tower"). */
export const towerEdge = (t: Point): Point => addVec(t, unit([50 - t[0], 50 - t[1]]), EDGE_IN);
/* Who soaks which Ecliptic tower (decisions, from the mini-guide and wtfdig): MT the first tank
   tower clockwise from A, OT the first counterclockwise; M1 the first two-player tower clockwise,
   M2 the first counterclockwise, each on its edge; the two in the middle dead center, the first in
   H1 > H2 > R1 > R2 clockwise. `tanks` are the tank towers, as indexes of ECL_CORNERS. Each
   soaker's tower is an index of ECL_CORNERS too. */
export function eclTowerOf(plan: EclPlan, tanks: readonly number[]): Partial<Record<Role, number>> {
  const cw = [0, 1, 2, 3],
    ccw = [3, 2, 1, 0],
    pairs = cw.filter((i) => !tanks.includes(i));
  const [first, second] = eclMiddle(plan);
  return {
    MT: cw.find((i) => tanks.includes(i)) ?? 0,
    OT: ccw.find((i) => tanks.includes(i)) ?? 1,
    M1: pairs[0],
    M2: pairs[1],
    [first]: pairs[0],
    [second]: pairs[1],
  };
}
/** Where each soaker stands in their Ecliptic tower (eclTowerOf): a melee on its edge, the others
    on its middle. */
export function eclSoakers(plan: EclPlan, tanks: readonly number[]): Partial<Record<Role, Point>> {
  // TS note: Object.entries loses the key type, so the cast says the keys are roles again.
  const taken = Object.entries(eclTowerOf(plan, tanks)) as [Role, number][];
  return Object.fromEntries(
    taken.map(([who, i]) => {
      const tower = ECL_TOWER_AT[ECL_CORNERS[i]];
      return [who, who === "M1" || who === "M2" ? towerEdge(tower) : tower];
    }),
  );
}
/* Where each player is when the tether lines go off: the tethered in their corners; the others in a
   square inside the hitbox, one on each intercard (Hector's video, 20:40): the north wall's player
   NW, the south wall's NE, M1 SW and M2 SE. */
export function eclEnd(plan: EclPlan, x: Role): Point {
  const c = cornerOf(plan, x);
  if (c) return CORNER_STAND[c];
  return x === plan.north ? ECL_WAIT.north.c : x === plan.south ? ECL_WAIT.south.c : polar(x === "M1" ? 225 : 135, 5);
}

/** The pairs of Ecliptic towers that can be the tank towers, as indexes of ECL_CORNERS. */
const TANK_PAIRS = [
  [0, 1],
  [0, 2],
  [0, 3],
  [1, 2],
  [1, 3],
  [2, 3],
] as const;
/** Which two towers are the tank towers, at random. A drill draws it before the marked players,
    so each pattern code keeps its pattern. */
export const randomTankTowers = (): readonly number[] => pickOne(TANK_PAIRS);
/** Two of the healers and ranged at random: the ones the puddle markers go on. */
export const randomMarked = (): [EclBaiter, EclBaiter] => shuffle([...BAITERS]).slice(0, 2) as [EclBaiter, EclBaiter];
const isEclBaiter = (x: Role): x is EclBaiter => BAITERS.some((b) => b === x);
/** Where everyone stands as Ecliptic Stampede starts: the healers and ranged on their start
    spots, the tanks and melee at `inner`, under the boss. */
export const eclStartParty = (role: Role, inner: (x: Role) => PartySpot): PartySpots =>
  partyBy(role, (x) => (isEclBaiter(x) ? ECL_START[x] : inner(x)));
/** How far out from the boss you stand in a Two-way Fireball Line Stack, in units: [nearest,
    farthest, best]. The melee bait each Line Stack on his hitbox (12.5). Behind them, a marked
    player stands just outside it and a tethered player farther out (the owner, November 25, from
    Hector's Fixed Stampede mini-guide at 2:44: about 11.5, 16 and 20; the raidplan says "Baits ON
    the hitbox, non-baits OUTSIDE the hitbox"). So nobody but the melee baits the line. */
export const TWO_WAY_MARKED = [13.5, 20, 16] as const,
  TWO_WAY_TETHERED = [18, 34, 20] as const;
/** The fireballs for a melee: the start is random, as a melee has no wall or corner of its own. */
export function meleeFireTry(role: Role): [EclMeteors, EclPlan] {
  const meteors = pickOne(ECL_METEORS);
  return [meteors, eclPlan(role, randomMarked(), meteors)];
}
/** How far out from the boss a melee baits a Two-way Fireball Line Stack: on his hitbox (12.5),
    in front of the marked player (13.5 and out). The inner end is the app's choice. */
export const TWO_WAY_MELEE = [8, 13.5, HITBOX] as const;
/** The fireballs for a tank: your tether's corner and the rest of the start at random. */
export function tankFireTry(role: Role): [EclPlace, EclMeteors, EclPlan] {
  const corner = randomCorner(),
    meteors = pickOne(ECL_METEORS);
  return [corner, meteors, eclPlan(role, randomMarked(), meteors, corner)];
}

/** Heartbreak Kick: who soaks each set of hits on its tower, in order (the owner's static,
    2026-12-10). A tank soaks alone, with an invuln; everyone else stays out of the tower. */
export const KICK_SETS = [
  { hits: 5, soaker: "MT" },
  { hits: 6, soaker: "OT" },
  { hits: 7, soaker: "party" },
] as const;
