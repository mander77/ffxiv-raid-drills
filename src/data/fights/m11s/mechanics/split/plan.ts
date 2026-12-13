// Arena Split: the platforms, the towers and the portals, where everyone resolves each round,
// and the random rolls.

import { addVec, angOf, leftOf, unit, zoneCenter } from "../../../../../lib/geometry";
import type { Placed } from "../../../../../lib/mechanics/part";
import type { Stack } from "../../../../../lib/mechanics/stackSpread";
import { isTank, partyOf, ROLE_NAMES } from "../../../../../lib/party";
import { pickOne, random, shuffle } from "../../../../../lib/random";
import { assertEveryKey, byLp } from "../../../../../lib/roles";
import type { Point, RectZone, Role } from "../../../../../types";
import { PLATFORM_X, PORTAL_OUT } from "../../attacks";

/* ---------- Arena Split ----------
   Two platforms, west and east, from Flatliner to the Crown of Arcadia, drawn from BossMod
   (PLATFORM_X). Light party 1 (H1) starts west, light party 2 (H2) east (Hector No Buddies).
   Each tower knocks you back: with a tether to the other platform, without one to the same
   platform. You have a tether in one of the two rounds and not in the other. Where your portals
   are decides which platform you end on, so after the second round it is not fixed. */
export type SplitSide = "west" | "east";
/** An end of a platform: north or south. */
export type SplitEnd = "north" | "south";
/** A half of a platform's width: the inner half, next to the boss, or the outer half. */
export type SplitHalf = "inner" | "outer";
/** Your platform for the first towers: light party 1 west, light party 2 east (Hector No Buddies). */
export const homeSide = (role: Role): SplitSide => byLp(role, "west", "east");
export const otherSide = (p: SplitSide): SplitSide => (p === "west" ? "east" : "west");
export const otherEnd = (e: SplitEnd): SplitEnd => (e === "north" ? "south" : "north");
export const otherHalf = (h: SplitHalf): SplitHalf => (h === "inner" ? "outer" : "inner");
/** The middle of a platform's west to east span: where its inner and outer halves meet. */
export const platformMid = (side: SplitSide): number => (PLATFORM_X[side][0] + PLATFORM_X[side][1]) / 2;
/** The west and east edges of a half of a platform. */
export function halfX(side: SplitSide, half: SplitHalf): [number, number] {
  const [x0, x1] = PLATFORM_X[side],
    m = platformMid(side);
  return (side === "west") === (half === "outer") ? [x0, m] : [m, x1];
}
/** A whole platform, as a zone. */
export const platformZone = (side: SplitSide): RectZone => ({ rect: [PLATFORM_X[side][0], 0, PLATFORM_X[side][1], 100] });
/** The middle of a platform's inner edge, next to the boss: the Fire Breath bait, the puddles and
    Massive Meteor. The same zone as Learn's Fire Breath card. Its width is the app's choice. */
export const SPLIT_INNER: Record<SplitSide, RectZone> = {
  west: { rect: [PLATFORM_X.west[1] - 10.5, 38, PLATFORM_X.west[1], 62] },
  east: { rect: [PLATFORM_X.east[0], 38, PLATFORM_X.east[0] + 10.5, 62] },
};
/** Where a tether waits for the Fire Breath markers: a step back from SPLIT_INNER, so every
    spot in it is further from the boss than every spot there, as Fire Breath marks the four
    closest players. Its size and the gap are the app's choice. */
export const SPLIT_BACK: Record<SplitSide, RectZone> = {
  west: { rect: [SPLIT_INNER.west.rect[0] - 11, 38, SPLIT_INNER.west.rect[0] - 5, 62] },
  east: { rect: [SPLIT_INNER.east.rect[2] + 5, 38, SPLIT_INNER.east.rect[2] + 11, 62] },
};
/** The four towers, one in each quadrant, next to its number waymark (the first and second towers
    and Arcadion Avalanche). The app's spots, from Hector's video ("one in each corner"): cactbot
    and BossMod give no tower spots (BossMod reads them from the game). The owner to check them
    against the video's frames. */
export const SPLIT_TOWER: Record<SplitSide, Record<SplitEnd, Point>> = {
  west: { north: [11, 23], south: [11, 77] },
  east: { north: [89, 23], south: [89, 77] },
};
/** How many players soak each Arena Split tower (the drills of the split and Arcadion Avalanche). */
export const SPLIT_SOAK = 2;
export const SPLIT_TOWER_SPOTS: readonly Point[] = [
  SPLIT_TOWER.west.north,
  SPLIT_TOWER.east.north,
  SPLIT_TOWER.west.south,
  SPLIT_TOWER.east.south,
];
/** Your tether's portal at a tower: on `portalSide`, in the half away from where the tower throws
    you, so the tether can stretch (as in the full fight). Across (portal on your side) keeps you at
    the tower's end; staying sends you to the other end. `endsSide` is the side whose portals are
    near the ends. */
export const towerPortal = (side: SplitSide, towerEnd: SplitEnd, portalSide: SplitSide, endsSide: SplitSide): Point =>
  portalAt(portalSide, portalSide === side ? otherEnd(towerEnd) : towerEnd, endsSide);
/** The number waymark at each end of each platform, where a Fire Breath marker goes. */
export const WAYMARK: Record<SplitSide, Record<SplitEnd, { n: number; p: Point }>> = {
  west: { north: { n: 1, p: [10, 22.5] }, south: { n: 4, p: [10, 77.5] } },
  east: { north: { n: 2, p: [90, 22.5] }, south: { n: 3, p: [90, 77.5] } },
};
/** The end of your first tower. Hector No Buddies puts tanks and ranged north, healers and melee
    south (H1 SW, H2 SE, R1 NW, R2 NE). */
export const firstTowerEnd = (role: Role): SplitEnd => firstTower(role).end;
export const randomEnd = (): SplitEnd => (random() < 0.5 ? "north" : "south");
export const randomSide = (): SplitSide => (random() < 0.5 ? "west" : "east");
export const randomHalf = (): SplitHalf => (random() < 0.5 ? "inner" : "outer");

/* The tether portals: two just outside each platform's outer wall, PORTAL_OUT out. One side has
   its pair near the ends (5 and 35 yalms from the north wall), the other near the middle (15 and
   25). Which side is random each round. BossMod has no portal spots, so they come from cactbot's
   trigger "R11S Arena Split Majestic Meteowrath Tether Collect" (z 85, 95, 105, 115). */
const PORTAL_Y = { ends: [12.5, 87.5], middle: [37.5, 62.5] } as const;
/** The portal on `side`'s outer wall, in its north or south half. `endsSide` is the side whose
    portals are near the ends. */
export function portalAt(side: SplitSide, half: SplitEnd, endsSide: SplitSide): Point {
  const x = side === "west" ? PLATFORM_X.west[0] - PORTAL_OUT : PLATFORM_X.east[1] + PORTAL_OUT;
  return [x, PORTAL_Y[side === endsSide ? "ends" : "middle"][half === "north" ? 0 : 1]];
}
export const SIDES: readonly SplitSide[] = ["west", "east"],
  ENDS: readonly SplitEnd[] = ["north", "south"];
/** A quadrant of the split arena: a platform and its end. */
export interface Quad {
  side: SplitSide;
  end: SplitEnd;
}
/** Where each player resolves one round of tethers and markers: their quadrant, and whether they
    have a tether. Every quadrant holds one tethered player and one marker. */
export type SplitPlan = Record<Role, Quad & { tether: boolean }>;
/** Both rounds. */
export interface SplitPlans {
  r1: SplitPlan;
  r2: SplitPlan;
}
/** The first towers (Hector No Buddies): light party 1 west, light party 2 east; tanks and ranged
    north, healers and melee south. */
export const firstTower = (x: Role): Quad => ({
  side: homeSide(x),
  end: isTank(x) || partyOf(x).jobType === "Ranged" ? "north" : "south",
});
/** Everyone's first tower. */
export function firstTowers(): Record<Role, Quad> {
  const towers: Partial<Record<Role, Quad>> = Object.fromEntries(ROLE_NAMES.map((x) => [x, firstTower(x)]));
  assertEveryKey(ROLE_NAMES, towers);
  return towers;
}
/* One round, for everyone (Hector's video, 13:00 to 15:40). Each player starts at their tower.
   A player with no tether is never knocked across: they stay on their platform, at the end the
   knockback sends them to, and two on one platform take one end each. A tethered player ends on
   the platform across from their portal: as many cross from each platform, so each ends with two
   tethered players, one at each end. `you` is your own quadrant, which the rest fits around. */
function planRound(towers: Record<Role, Quad>, tethered: readonly Role[], you: { who: Role } & Quad): SplitPlan {
  const plan: Partial<SplitPlan> = {};
  plan[you.who] = { side: you.side, end: you.end, tether: tethered.includes(you.who) };
  /** Give each player of `xs` on platform `side` an end, one each, the preferred one when it is free. */
  const ends = (side: SplitSide, xs: readonly Role[], tether: boolean, pref: (x: Role) => SplitEnd): void => {
    const taken = new Set(
      ROLE_NAMES.flatMap((x) => {
        const q = plan[x];
        return q && q.side === side && q.tether === tether ? [q.end] : [];
      }),
    );
    for (const x of xs) {
      const end = taken.has(pref(x)) ? otherEnd(pref(x)) : pref(x);
      taken.add(end);
      plan[x] = { side, end, tether };
    }
  };
  for (const side of SIDES) {
    const markers = ROLE_NAMES.filter((x) => x !== you.who && !tethered.includes(x) && towers[x].side === side);
    ends(side, markers, false, (x) => otherEnd(towers[x].end));
  }
  // How many tethered players cross from each platform: the same on both sides. Yours counts.
  const from = (side: SplitSide): Role[] => tethered.filter((x) => towers[x].side === side);
  const youCross = tethered.includes(you.who) ? you.side !== towers[you.who].side : null;
  const counts = [0, 1, 2].filter((k) => youCross == null || (youCross ? k >= 1 : k <= from(towers[you.who].side).length - 1));
  const k = pickOne(counts);
  const crossers = SIDES.flatMap((side) => {
    const xs = from(side),
      rest = shuffle(xs.filter((x) => x !== you.who));
    return xs.includes(you.who) && youCross ? [you.who, ...rest.slice(0, k - 1)] : rest.slice(0, k);
  });
  for (const side of SIDES) {
    const xs = tethered.filter((x) => x !== you.who && (crossers.includes(x) ? otherSide(towers[x].side) : towers[x].side) === side);
    ends(side, xs, true, (x) => (crossers.includes(x) ? towers[x].end : otherEnd(towers[x].end)));
  }
  assertEveryKey(ROLE_NAMES, plan);
  return plan;
}
/** Four tethers for the first round, two in each light party, so each platform keeps two players
    with no tether. You have one when `yours` is true. */
function firstTethers(role: Role, yours: boolean): Role[] {
  const lp = (n: 1 | 2): Role[] => ROLE_NAMES.filter((x) => partyOf(x).lp === n);
  return ([1, 2] as const).flatMap((n) => {
    const mates = lp(n).filter((x) => x !== role),
      need = 2 - (yours && partyOf(role).lp === n ? 1 : 0);
    return [...(yours && partyOf(role).lp === n ? [role] : []), ...shuffle(mates).slice(0, need)];
  });
}
/** The other player in your first tower, in your light party (Hector No Buddies): healer and melee, or tank and ranged. */
const towerMate = (role: Role): Role => {
  const mine = firstTower(role),
    mate = ROLE_NAMES.find((x) => x !== role && firstTower(x).side === mine.side && firstTower(x).end === mine.end);
  if (!mate) throw new Error("no tower mate for " + role);
  return mate;
};
/* The first round's tethers, and whether you walk back to your tower's end. With no tether, you
   and your tower mate both get knocked to the platform's other end. When neither of you has a
   tether, one of you walks back: no source gives a rule ("adjust to each other", Hector's video,
   13:41; "use body language", the Toxic Friends Arena Split raidplan, slide 3). So the try rolls
   who walks, and both roles learn both ways (the owner, 2026-11-28). */
export function firstRound(role: Role, t1: boolean): { tethered1: Role[]; walk: boolean } {
  const tethered1 = firstTethers(role, t1);
  // The roll is always drawn, so the parts after it keep their codes whatever happens here.
  const roll = random();
  return { tethered1, walk: !t1 && !tethered1.includes(towerMate(role)) && roll < 0.5 };
}
/** Your tower mate in the first round, when neither of you has a tether, and whether you walked
    back to the tower's end (they stay where the knockback put you both). */
export function roundPair(role: Role, plans: SplitPlans): { who: Role; walk: boolean } | undefined {
  const who = towerMate(role);
  if (plans.r1[role].tether || plans.r1[who].tether) return undefined;
  return { who, walk: plans.r1[role].end === firstTower(role).end };
}
/** Both rounds for everyone, around your own quadrants: `you1` at the end of the first round,
    `you2` at the end of the second. The tethers swap in the second round. */
export function splitPlans(role: Role, t1: boolean, you1: Quad, you2: Quad, tethered1: Role[] = firstTethers(role, t1)): SplitPlans {
  const r1 = planRound(firstTowers(), tethered1, { who: role, ...you1 });
  const r2 = planRound(
    r1,
    ROLE_NAMES.filter((x) => !tethered1.includes(x)),
    { who: role, ...you2 },
  );
  return { r1, r2 };
}
/** Your own path through both rounds, at random, the way the full fight builds it: a tether in the
    first round when `t1`, else in the second, and a tower that knocks you across or along. The
    caller rolls `t1`, so whether random() runs never depends on what a caller passes. */
export function randomPath(role: Role, t1: boolean, walk = false): { t1: boolean; you1: Quad; you2: Quad } {
  const tower = firstTower(role),
    across1 = t1 && random() < 0.5,
    across2 = !t1 && random() < 0.5;
  // Knocked along to the other end, unless you walk back (firstRound).
  const you1: Quad = across1
    ? { side: otherSide(tower.side), end: tower.end }
    : { side: tower.side, end: walk ? tower.end : otherEnd(tower.end) };
  const you2: Quad = across2 ? { side: otherSide(you1.side), end: you1.end } : { side: you1.side, end: otherEnd(you1.end) };
  return { t1, you1, you2 };
}
/** Both rounds at random, for a Practice try, with your tether in the first round when `t1`. */
export function randomSplit(role: Role, t1: boolean): { t1: boolean; you1: Quad; you2: Quad; plans: SplitPlans } {
  const { tethered1, walk } = firstRound(role, t1),
    path = randomPath(role, t1, walk);
  return { ...path, plans: splitPlans(role, t1, path.you1, path.you2, tethered1) };
}
/** A round with you at `you` and the others filling the other places in `order`, one tethered
    player and one marker in each quadrant: for a picture or a test that needs any valid round. */
export function lineupPlan(role: Role, tether: boolean, you: Quad, order: readonly Role[] = ROLE_NAMES): SplitPlan {
  const plan: Partial<SplitPlan> = {},
    free = order.filter((x) => x !== role);
  plan[role] = { ...you, tether };
  for (const side of SIDES)
    for (const end of ENDS)
      for (const t of [true, false]) {
        const who = side === you.side && end === you.end && t === tether ? undefined : free.shift();
        if (who) plan[who] = { side, end, tether: t };
      }
  assertEveryKey(ROLE_NAMES, plan);
  return plan;
}
/** The other players' tethers in a round: each tethered player's portal. A tether ends on the
    platform across from its portal, at the end away from it, so its portal is on the other side,
    in the other half. */
export function partyPortals(role: Role, plan: SplitPlan, endsSide: SplitSide): Partial<Record<Role, Point>> {
  return Object.fromEntries(
    ROLE_NAMES.filter((x) => x !== role && plan[x].tether).map((x) => [
      x,
      portalAt(otherSide(plan[x].side), otherEnd(plan[x].end), endsSide),
    ]),
  );
}
/** Who stands in a quadrant in a round: its tethered player or its marker. */
export const whoAt = (plan: SplitPlan, q: Quad, tether: boolean): Role | undefined =>
  ROLE_NAMES.find((x) => plan[x].side === q.side && plan[x].end === q.end && plan[x].tether === tether);
/** Where a player waits for the next towers: the outer corner of the quadrant they ended in, the
    tethered player by the wall and the marker a step in. The app's choice. */
export const quadCorner = (q: Quad, tether: boolean): Point => [
  q.side === "west" ? PLATFORM_X.west[0] + 5 : PLATFORM_X.east[1] - 5,
  q.end === "north" ? (tether ? 5 : 13) : tether ? 95 : 87,
];
/** Everyone's start for the towers after a round: in the corner of the quadrant they ended in. */
export const cornersAfter = (role: Role, plan: SplitPlan): Partial<Record<Role, Point>> =>
  Object.fromEntries(ROLE_NAMES.filter((x) => x !== role).map((x) => [x, quadCorner(plan[x], plan[x].tether)]));
/** One round of tethers and Fire Breath markers, as you play it. */
export interface SplitRound {
  /** You have a tether this round. */
  tether: boolean;
  /** Your platform. */
  side: SplitSide;
  /** Your end of the platform: with a tether, the end away from your portal; without one, the end
      you were knocked to. */
  end: SplitEnd;
  /** The half of your platform the side portal lines cover. */
  covered: SplitHalf;
  /** The side whose tether portals are near the ends; the other side's are near the middle. */
  endsSide: SplitSide;
  /** Where everyone resolves this round. */
  plan: SplitPlan;
  /** The first round with no tether for you and your tower mate: who they are, and whether you
      walked back to the tower's end (roundPair). */
  pair?: { who: Role; walk: boolean };
  /** The end of the platforms the side portal lines' portals stand at (random each round). North
      when left out: where BossMod starts the lines. */
  lineEnd?: SplitEnd;
}

/** Where a tower must send you: across to the other platform, or along yours to its other end. */
export type Knock = "across" | "along";
/** A tether ends on the platform across from its portal. So it needs the knockback across only
    when its portal is on your own side; when the portal is already across, you stay. */
export const knockFor = (side: SplitSide, portal: Point | null): Knock =>
  portal && (portal[0] < 50 ? "west" : "east") === side ? "across" : "along";
/** Who has Massive Meteor's stack marker on your platform, and at which end they stand. */
export interface StackWearer {
  who: Role;
  end: SplitEnd;
}
/** The stack marker goes on one of the four players of each platform: on you one time in four.
    After the swaps any of the others can be on your platform with you. Random. */
export function randomStackWearer(role: Role, plan: SplitPlan): StackWearer {
  const mates = ROLE_NAMES.filter((x) => plan[x].side === plan[role].side);
  const who = pickOne(mates);
  return { who, end: plan[who].end };
}
/** Massive Meteor's two stacks: the four players of each platform, in close at the middle of its
    inner edge (Hector's video, 16:40). */
export const massiveStacks = (plan: SplitPlan): Stack[] =>
  SIDES.map((side) => ({ at: zoneCenter(SPLIT_INNER[side]), players: ROLE_NAMES.filter((x) => plan[x].side === side) }));

/* Arcadion Avalanche's slam (cactbot names its four casts by the safe corner: "NE Safe",
   "SW Safe"...). BossMod gives a 40 x 40 yalm rect with no origin or angle, so where it lands is
   the app's choice, from the telegraph in FFXIVSiggy's video (https://youtu.be/TWoeJotgc3U, 8:07)
   as the owner read it: its edge runs from the platform's far corner closest to the boss to the
   outer wall, AVALANCHE_CUT in from the far end (10 yalms, about 27 degrees). The far outer
   corner is safe. */
export const AVALANCHE_CUT = 25;
/** The edges of the platform `back` that the slam's shape reads: the inner one by the boss, the
    outer one at the wall, the end `safe` (far from his turn), the near end, and where the slam's
    edge meets the outer wall. */
export function avalancheEdges(back: SplitSide, safe: SplitEnd) {
  const [x0, x1] = PLATFORM_X[back],
    far = safe === "north" ? 0 : 100;
  return {
    inner: back === "west" ? x1 : x0,
    outer: back === "west" ? x0 : x1,
    far,
    near: 100 - far,
    cut: safe === "north" ? AVALANCHE_CUT : 100 - AVALANCHE_CUT,
  };
}
/** Where the slam's rect lands on the platform `back`: it starts on the slam's edge and points
    at the near end, so it covers all of the platform but the far outer corner. Its start is the
    point of that edge halfway along the platform's shadow on it, so the rect's width covers both
    walls. */
export function avalancheSlam(back: SplitSide, safe: SplitEnd): Placed {
  const { inner, outer, far, near, cut } = avalancheEdges(back, safe);
  const from: Point = [inner, far],
    along = unit([outer - inner, cut - far]),
    // The near outer corner is the platform's furthest point along the edge.
    reach = (outer - inner) * along[0] + (near - far) * along[1],
    left = leftOf(along),
    // The side of the edge the near end is on.
    toNear: Point = left[1] * (near - far) > 0 ? left : [-left[0], -left[1]];
  return { at: addVec(from, along, reach / 2), facing: angOf(toNear) };
}
