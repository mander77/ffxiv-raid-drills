// Arena Split: the plans, the towers, the portal lines, Massive Meteor and Arcadion Avalanche.

import { addVec, attackHits, dist, inZone, polar, thrownTo, unit, zoneCenter } from "../../../../geometry";
import { stackedAt } from "../../../../lib/partyRoute";
import { random, shuffle } from "../../../../lib/random";
import { assertEveryKey, byLp, byRole, bySlot } from "../../../../lib/slots";
import { isSupport, markRole, partyOf } from "../../../../party";
import type { Lines, Overlay, PartySpot, PartySpots, Point, RectZone, Scene, SlotName, Step, StepResult, Zone } from "../../../../types";
import { FLATLINER_KNOCKBACK, fireBreath, isStretched, LINE_PORTAL_OUT, MAJESTIC_PUDDLE, MELEE_R, massiveMeteor, PLATFORM_X, PORTAL_OUT, soakTower, TETHER_STRETCH, TOWER_KNOCKBACK, TOWER_R, towerHit, towerThrow, wrathLine } from "../attacks";
import { AVALANCHE_RULE, massiveRule } from "../rules";
import { crossCircle, nearestTo, ray, rayArea, type Stretch } from "./areas";
import { BOSS, CENTER, partyBy, SLOT_NAMES } from "./shared";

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
/** The answers before Flatliner and at the lineup, for the healers and melee, who go south. */
export const FLATLINER_WEST = ["Close to the boss, on his west side, a little south.", "You get knocked to the west platform, south end."];
export const FLATLINER_EAST = ["Close to the boss, on his east side, a little south.", "You get knocked to the east platform, south end."];
export const LINEUP_WEST = ["West platform (light party 1), south end.", "Healers and melee go south."];
export const LINEUP_EAST = ["East platform (light party 2), south end.", "Healers and melee go south."];
/** The same for the ranged, who go north with the tanks. */
export const FLATLINER_NW = ["Close to the boss, on his west side, a little north.", "You get knocked to the west platform, north end."];
export const FLATLINER_NE = ["Close to the boss, on his east side, a little north.", "You get knocked to the east platform, north end."];
export const LINEUP_NW = ["West platform (light party 1), north end.", "Tanks and ranged go north."];
export const LINEUP_NE = ["East platform (light party 2), north end.", "Tanks and ranged go north."];
/** Your platform for the first towers: light party 1 west, light party 2 east (Hector No Buddies). */
export const homeSide = (s: SlotName): SplitSide => byLp(s, "west", "east");
export const otherSide = (p: SplitSide): SplitSide => p === "west" ? "east" : "west";
export const otherEnd = (e: SplitEnd): SplitEnd => e === "north" ? "south" : "north";
const otherHalf = (h: SplitHalf): SplitHalf => h === "inner" ? "outer" : "inner";
/** The middle of a platform's west to east span: where its inner and outer halves meet. */
const platformMid = (side: SplitSide): number => (PLATFORM_X[side][0] + PLATFORM_X[side][1]) / 2;
/** The west and east edges of a half of a platform. */
function halfX(side: SplitSide, half: SplitHalf): [number, number] {
  const [x0, x1] = PLATFORM_X[side], m = platformMid(side);
  return (side === "west") === (half === "outer") ? [x0, m] : [m, x1];
}
/** A whole platform, as a zone. */
export const platformZone = (side: SplitSide): RectZone => ({rect:[PLATFORM_X[side][0], 0, PLATFORM_X[side][1], 100]});
/** The middle of a platform's inner edge, next to the boss: the Fire Breath bait, the puddles and
    Massive Meteor. The same zone as Learn's Fire Breath card. Its width is the app's choice. */
export const SPLIT_INNER: Record<SplitSide, RectZone> = {
  west:{rect:[PLATFORM_X.west[1] - 10.5, 38, PLATFORM_X.west[1], 62]}, east:{rect:[PLATFORM_X.east[0], 38, PLATFORM_X.east[0] + 10.5, 62]}};
/** Where a tether waits for the Fire Breath markers: a step back from SPLIT_INNER, so every
    spot in it is further from the boss than every spot there, as Fire Breath marks the four
    closest players. Its size and the gap are the app's choice. */
export const SPLIT_BACK: Record<SplitSide, RectZone> = {
  west:{rect:[SPLIT_INNER.west.rect[0] - 11, 38, SPLIT_INNER.west.rect[0] - 5, 62]}, east:{rect:[SPLIT_INNER.east.rect[2] + 5, 38, SPLIT_INNER.east.rect[2] + 11, 62]}};
/** The four towers, one in each quadrant, next to its number waymark (the first and second towers
    and Arcadion Avalanche). The app's spots, from Hector's video ("one in each corner"): cactbot
    and BossMod give no tower spots (BossMod reads them from the game). The owner to check them
    against the video's frames. */
export const SPLIT_TOWER: Record<SplitSide, Record<SplitEnd, Point>> = {west:{north:[11, 23], south:[11, 77]}, east:{north:[89, 23], south:[89, 77]}};
/** How many players soak each Arena Split tower (the drills of the split and Arcadion Avalanche). */
export const SPLIT_SOAK = 2;
const SPLIT_TOWER_SPOTS: readonly Point[] = [SPLIT_TOWER.west.north, SPLIT_TOWER.east.north, SPLIT_TOWER.west.south, SPLIT_TOWER.east.south];
const SPLIT_TOWERS: Overlay[] = SPLIT_TOWER_SPOTS.map(p => soakTower(p, SPLIT_SOAK));
/** What your tower step shows after the answer: the four towers going off (Explosion) and your
    knockback, from the best spot of your tower. The other three towers must miss you. */
function towerReveal(side: SplitSide, end: SplitEnd, knock: Knock): Pick<Step, "reveal" | "hits"> {
  const c = SPLIT_TOWER[side][end], best = addVec(c, knockDir(side, end, knock), TOWER_R / 2);
  return {reveal:[...SPLIT_TOWER_SPOTS.map(towerHit), ...towerThrow(c, best)], hits:SPLIT_TOWER_SPOTS.filter(p => p !== c).map(towerHit)};
}
/** Your tether's portal at a tower: on `portalSide`, in the half away from where the tower throws
    you, so the tether can stretch (as in the full fight). Across (portal on your side) keeps you at
    the tower's end; staying sends you to the other end. */
export const towerPortal = (side: SplitSide, towerEnd: SplitEnd, portalSide: SplitSide): Point =>
  portalAt(portalSide, portalSide === side ? otherEnd(towerEnd) : towerEnd, randomEndsSide());
/** The number waymark at each end of each platform, where a Fire Breath marker goes. */
const WAYMARK: Record<SplitSide, Record<SplitEnd, {n: number; p: Point}>> = {
  west:{north:{n:1, p:[10, 22.5]}, south:{n:4, p:[10, 77.5]}}, east:{north:{n:2, p:[90, 22.5]}, south:{n:3, p:[90, 77.5]}}};
const quadrant = (side: SplitSide, end: SplitEnd): string => (end === "north" ? "N" : "S") + (side === "west" ? "W" : "E");
/** Your mark on the arena, where you stood at the end of the last tethers and markers: the outer
    corner at that end of the platform, clear of its tower and of the tower's label. */
const lastSpot = (s: SlotName, side: SplitSide, end: SplitEnd): Extract<Overlay, {t: "mark"}> =>
  ({t:"mark", x:side === "west" ? PLATFORM_X.west[0] + 5 : PLATFORM_X.east[1] - 5, y:end === "north" ? 5 : 95, l:s, r:markRole(partyOf(s).role)});
/** The end of your first tower. Hector No Buddies puts tanks and ranged north, healers and melee
    south (H1 SW, H2 SE, R1 NW, R2 NE). */
export const firstTowerEnd = (s: SlotName): SplitEnd => firstTower(s).end;
export const randomEnd = (): SplitEnd => random() < 0.5 ? "north" : "south";
export const randomSide = (): SplitSide => random() < 0.5 ? "west" : "east";
export const randomHalf = (): SplitHalf => random() < 0.5 ? "inner" : "outer";

/* The tether portals: two just outside each platform's outer wall, PORTAL_OUT out. One side has
   its pair near the ends (5 and 35 yalms from the north wall), the other near the middle (15 and
   25). Which side is random each round. BossMod has no portal spots, so they come from cactbot's
   trigger "R11S Arena Split Majestic Meteowrath Tether Collect" (z 85, 95, 105, 115). */
const PORTAL_Y = {ends:[12.5, 87.5], middle:[37.5, 62.5]} as const;
/** The portal on `side`'s outer wall, in its north or south half. `endsSide` is the side whose
    portals are near the ends. */
export function portalAt(side: SplitSide, half: SplitEnd, endsSide: SplitSide): Point {
  const x = side === "west" ? PLATFORM_X.west[0] - PORTAL_OUT : PLATFORM_X.east[1] + PORTAL_OUT;
  return [x, PORTAL_Y[side === endsSide ? "ends" : "middle"][half === "north" ? 0 : 1]];
}
const SIDES: readonly SplitSide[] = ["west", "east"], ENDS: readonly SplitEnd[] = ["north", "south"];
/** The four tether portals, as the arena draws them. */
export const portalsOf = (endsSide: SplitSide): Overlay[] =>
  SIDES.flatMap(sd => ENDS.map((h): Overlay => { const [x, y] = portalAt(sd, h, endsSide); return {t:"portal", x, y, vert:false}; }));
export const randomEndsSide = randomSide;
/** A quadrant of the split arena: a platform and its end. */
export interface Quad { side: SplitSide; end: SplitEnd }
/** Where each player resolves one round of tethers and markers: their quadrant, and whether they
    have a tether. Every quadrant holds one tethered player and one marker. */
export type SplitPlan = Record<SlotName, Quad & {tether: boolean}>;
/** Both rounds. */
export interface SplitPlans { r1: SplitPlan; r2: SplitPlan }
/** The first towers (Hector No Buddies): light party 1 west, light party 2 east; tanks and ranged
    north, healers and melee south. */
export const firstTower = (x: SlotName): Quad => ({side:homeSide(x), end:partyOf(x).role === "Tank" || partyOf(x).role === "Ranged" ? "north" : "south"});
/** Everyone's first tower. */
function firstTowers(): Record<SlotName, Quad> {
  const towers: Partial<Record<SlotName, Quad>> = Object.fromEntries(SLOT_NAMES.map(x => [x, firstTower(x)]));
  assertEveryKey(SLOT_NAMES, towers);
  return towers;
}
/* One round, for everyone (Hector's video, 13:00 to 15:40). Each player starts at their tower.
   A player with no tether is never knocked across: they stay on their platform, at the end the
   knockback sends them to, and two on one platform take one end each. A tethered player ends on
   the platform across from their portal: as many cross from each platform, so each ends with two
   tethered players, one at each end. `you` is your own quadrant, which the rest fits around. */
function planRound(towers: Record<SlotName, Quad>, tethered: readonly SlotName[], you: {who: SlotName} & Quad): SplitPlan {
  const plan: Partial<SplitPlan> = {};
  plan[you.who] = {side:you.side, end:you.end, tether:tethered.includes(you.who)};
  /** Give each player of `xs` on platform `side` an end, one each, the preferred one when it is free. */
  const ends = (side: SplitSide, xs: readonly SlotName[], tether: boolean, pref: (x: SlotName) => SplitEnd): void => {
    const taken = new Set(SLOT_NAMES.flatMap(x => { const q = plan[x]; return q && q.side === side && q.tether === tether ? [q.end] : []; }));
    for (const x of xs) {
      const end = taken.has(pref(x)) ? otherEnd(pref(x)) : pref(x);
      taken.add(end);
      plan[x] = {side, end, tether};
    }
  };
  for (const side of SIDES) {
    const markers = SLOT_NAMES.filter(x => x !== you.who && !tethered.includes(x) && towers[x].side === side);
    ends(side, markers, false, x => otherEnd(towers[x].end));
  }
  // How many tethered players cross from each platform: the same on both sides. Yours counts.
  const from = (side: SplitSide): SlotName[] => tethered.filter(x => towers[x].side === side);
  const youCross = tethered.includes(you.who) ? you.side !== towers[you.who].side : null;
  const counts = [0, 1, 2].filter(k => youCross == null || (youCross ? k >= 1 : k <= from(towers[you.who].side).length - 1));
  const k = counts[Math.floor(random() * counts.length)];
  const crossers = SIDES.flatMap(side => {
    const xs = from(side), rest = shuffle(xs.filter(x => x !== you.who));
    return xs.includes(you.who) && youCross ? [you.who, ...rest.slice(0, k - 1)] : rest.slice(0, k);
  });
  for (const side of SIDES) {
    const xs = tethered.filter(x => x !== you.who && (crossers.includes(x) ? otherSide(towers[x].side) : towers[x].side) === side);
    ends(side, xs, true, x => crossers.includes(x) ? towers[x].end : otherEnd(towers[x].end));
  }
  assertEveryKey(SLOT_NAMES, plan);
  return plan;
}
/** Four tethers for the first round, two in each light party, so each platform keeps two players
    with no tether. You have one when `yours` is true. */
function firstTethers(s: SlotName, yours: boolean): SlotName[] {
  const lp = (n: 1 | 2): SlotName[] => SLOT_NAMES.filter(x => partyOf(x).lp === n);
  return ([1, 2] as const).flatMap(n => {
    const mates = lp(n).filter(x => x !== s), need = 2 - (yours && partyOf(s).lp === n ? 1 : 0);
    return [...(yours && partyOf(s).lp === n ? [s] : []), ...shuffle(mates).slice(0, need)];
  });
}
/** The other player in your first tower, in your light party (Hector No Buddies): healer and melee, or tank and ranged. */
const towerMate = (s: SlotName): SlotName => {
  const mine = firstTower(s), mate = SLOT_NAMES.find(x => x !== s && firstTower(x).side === mine.side && firstTower(x).end === mine.end);
  if (!mate) throw new Error("no tower mate for " + s);
  return mate;
};
/* The first round's tethers, and whether you walk back to your tower's end. With no tether, you
   and your tower mate both get knocked to the platform's other end. When neither of you has a
   tether, one of you walks back: no source gives a rule ("adjust to each other", Hector's video,
   13:41; "use body language", the Toxic Friends Arena Split raidplan, slide 3). So the try rolls
   who walks, and both slots learn both ways (the owner, 2026-11-28). */
export function firstRound(s: SlotName, t1: boolean): {tethered1: SlotName[]; walk: boolean} {
  const tethered1 = firstTethers(s, t1);
  // The roll is always drawn, so the parts after it keep their codes whatever happens here.
  const roll = random();
  return {tethered1, walk:!t1 && !tethered1.includes(towerMate(s)) && roll < 0.5};
}
/** Your tower mate in the first round, when neither of you has a tether, and whether you walked
    back to the tower's end (they stay where the knockback put you both). */
export function roundPair(s: SlotName, plans: SplitPlans): {who: SlotName; walk: boolean} | undefined {
  const who = towerMate(s);
  if (plans.r1[s].tether || plans.r1[who].tether) return undefined;
  return {who, walk:plans.r1[s].end === firstTower(s).end};
}
/** Both rounds for everyone, around your own quadrants: `you1` at the end of the first round,
    `you2` at the end of the second. The tethers swap in the second round. */
export function splitPlans(s: SlotName, t1: boolean, you1: Quad, you2: Quad, tethered1: SlotName[] = firstTethers(s, t1)): SplitPlans {
  const r1 = planRound(firstTowers(), tethered1, {who:s, ...you1});
  const r2 = planRound(r1, SLOT_NAMES.filter(x => !tethered1.includes(x)), {who:s, ...you2});
  return {r1, r2};
}
/** Your own path through both rounds, at random, the way the full fight builds it: a tether in one
    round, and a tower that knocks you across or along. */
function randomPath(s: SlotName, t1 = random() < 0.5, walk = false): {t1: boolean; you1: Quad; you2: Quad} {
  const tower = firstTower(s), across1 = t1 && random() < 0.5, across2 = !t1 && random() < 0.5;
  // Knocked along to the other end, unless you walk back (firstRound).
  const you1: Quad = across1 ? {side:otherSide(tower.side), end:tower.end} : {side:tower.side, end:walk ? tower.end : otherEnd(tower.end)};
  const you2: Quad = across2 ? {side:otherSide(you1.side), end:you1.end} : {side:you1.side, end:otherEnd(you1.end)};
  return {t1, you1, you2};
}
/** Both rounds at random, for a Practice try. */
export function randomSplit(s: SlotName, t1 = random() < 0.5): {t1: boolean; you1: Quad; you2: Quad; plans: SplitPlans} {
  const {tethered1, walk} = firstRound(s, t1), path = randomPath(s, t1, walk);
  return {...path, plans:splitPlans(s, t1, path.you1, path.you2, tethered1)};
}
/** A round with you at `you` and the others filling the other places in `order`, one tethered
    player and one marker in each quadrant: for a picture or a test that needs any valid round. */
export function lineupPlan(s: SlotName, tether: boolean, you: Quad, order: readonly SlotName[] = SLOT_NAMES): SplitPlan {
  const plan: Partial<SplitPlan> = {}, free = order.filter(x => x !== s);
  plan[s] = {...you, tether};
  for (const side of SIDES) for (const end of ENDS) for (const t of [true, false]) {
    const who = side === you.side && end === you.end && t === tether ? undefined : free.shift();
    if (who) plan[who] = {side, end, tether:t};
  }
  assertEveryKey(SLOT_NAMES, plan);
  return plan;
}
/** Who stands in a quadrant in a round: its tethered player or its marker. */
const whoAt = (plan: SplitPlan, q: Quad, tether: boolean): SlotName | undefined =>
  SLOT_NAMES.find(x => plan[x].side === q.side && plan[x].end === q.end && plan[x].tether === tether);
/** Where a player waits for the next towers: the outer corner of the quadrant they ended in, the
    tethered player by the wall and the marker a step in. The app's choice. */
const quadCorner = (q: Quad, tether: boolean): Point =>
  [q.side === "west" ? PLATFORM_X.west[0] + 5 : PLATFORM_X.east[1] - 5, q.end === "north" ? (tether ? 5 : 13) : (tether ? 95 : 87)];
/** Everyone's start for the towers after a round: in the corner of the quadrant they ended in. */
const cornersAfter = (s: SlotName, plan: SplitPlan): Partial<Record<SlotName, Point>> =>
  Object.fromEntries(SLOT_NAMES.filter(x => x !== s).map(x => [x, quadCorner(plan[x], plan[x].tether)]));
/** Where each player soaks their tower, on the side that knocks them to `to`: across to the other
    platform, or along to the other end. Two in one tower with the same knock stand side by side. */
function towerParty(s: SlotName, towers: Record<SlotName, Quad>, to: (x: SlotName) => Quad): {party: PartySpots; from: Partial<Record<SlotName, Point>>} {
  const mine = towers[s], myTo = to(s), myZone = towerHalf(mine.side, mine.end, myTo.side !== mine.side ? "across" : "along");
  const party: PartySpots = {}, from: Partial<Record<SlotName, Point>> = {}, used: Point[] = ["fn" in myZone ? myZone.label : zoneCenter(myZone)];
  for (const x of SLOT_NAMES.filter(y => y !== s)) {
    const t = towers[x], d = to(x), knock: Knock = d.side !== t.side ? "across" : "along";
    from[x] = SPLIT_TOWER[t.side][t.end];
    if (t.side === mine.side && t.end === mine.end && d.side === myTo.side && d.end === myTo.end) { party[x] = "you"; continue; }
    const z = towerHalf(t.side, t.end, knock), at = "fn" in z ? z.label : zoneCenter(z);
    const p = used.some(q => dist(q, at) < 4) ? stackedAt(x, at) : at;
    used.push(p);
    party[x] = p;
  }
  return {party, from};
}

/** The side portal lines (Majestic Meteorain): one line covers a half of each platform's width,
    along its whole length. When it covers the inner half of one platform, it covers the outer
    half of the other (Hector's video and wtfdig). `covered` is the half of `side` it covers. */
export function portalLines(side: SplitSide, covered: SplitHalf): Overlay[] {
  const band = (sd: SplitSide, h: SplitHalf): Overlay => {
    const [x0, x1] = halfX(sd, h);
    return {t:"lane", rect:[x0, 0, x1, 100], soft:true};
  };
  const [x0, x1] = halfX(side, covered);
  // The tag sits north of the middle, clear of waymarks B and D and of the first puddle.
  return [band(side, covered), band(otherSide(side), otherHalf(covered)), {t:"tag", x:(x0 + x1) / 2, y:33, s:"PORTAL LINES"}];
}
/** The portals of the side portal lines, before they go off: one per line, LINE_PORTAL_OUT outside
    the north or the south wall (`lineEnd`: "either north or south", Hector's video, 12:39). Each
    line runs from its portal along the whole platform. You work out from them which half is hit. */
export function portalLinePortals(side: SplitSide, covered: SplitHalf, lineEnd: SplitEnd): Overlay[] {
  const y = lineEnd === "north" ? -LINE_PORTAL_OUT : 100 + LINE_PORTAL_OUT;
  const at = (sd: SplitSide, h: SplitHalf): Overlay => {
    const [x0, x1] = halfX(sd, h);
    return {t:"portal", x:(x0 + x1) / 2, y, vert:true};
  };
  return [at(side, covered), at(otherSide(side), otherHalf(covered))];
}

/** How to read the side portal lines before they go off. */
const PORTAL_LINES_WHY = "Each portal line runs from its portal along the whole platform.";
const SPLIT_ROUND_RULE: Lines = ["No tether: go in close to bait Fire Breath.", "Tether: wait a step back until the markers are out.",
  "Everyone baits the first puddle in close.",
  "Then each puddle just outside the last, toward your end.",
  "Tether: your end is away from your portal.", "No tether: your end is where you got knocked.",
  "Then a tether goes to the wall, a marker to the waymark's wall-side corner.",
  "Both stay out of the portal lines."];

/* Majestic Meteor: three puddles drop on the party, 2 seconds apart. The first goes in close, at
   the middle of the platform's inner edge. Each next one goes just outside the last, tight
   against the inner edge, toward your end (the owner's strat). The next spot is judged from
   where the last puddle actually dropped. */
/** The inner edge of a platform, where the second and third puddles go: tight against the gap
    (Hector's video). Its width is the app's choice. */
const INNER_STRIP: Record<SplitSide, [number, number]> = {west:[PLATFORM_X.west[1] - 6.5, PLATFORM_X.west[1]], east:[PLATFORM_X.east[0], PLATFORM_X.east[0] + 6.5]};
function splitPuddleAfter(side: SplitSide, end: SplitEnd): (results: StepResult[]) => Zone {
  const [xa, xb] = INNER_STRIP[side], dir = end === "north" ? -1 : 1, R = MAJESTIC_PUDDLE.r;
  return results => {
    const q: Point = results[results.length - 1].drop ?? zoneCenter(SPLIT_INNER[side]);
    const fn = (p: Point): boolean => {
      const d = dist(p, q);
      return p[1] >= 0 && p[1] <= 100 && p[0] >= xa && p[0] <= xb && (p[1] - q[1]) * dir > 0 && d >= R && d <= R + 6;
    };
    const ideal: Point = [(xa + xb) / 2, q[1] + dir * (R + 1)];
    const label = fn(ideal) ? ideal : nearestTo(ideal, fn) ?? ideal;
    return {fn, label, show:[{c:label, r:4.5}]};
  };
}
type Band = Extract<Overlay, {t: "band"}>;
/** One side of a convex shape: the points p with n·p < d are inside it. */
interface Side { n: Point; d: number }
/** What a zone leaves out: a circle, or a convex shape (a band, a wedge) given by its sides. */
type Hole = {q: Point; r: number} | {sides: readonly Side[]};
const dot = (a: Point, b: Point): number => a[0] * b[0] + a[1] * b[1];
/** A band (a line attack) as a hole: its rectangle, from where it starts to where it ends. */
const bandHole = (b: Band): Hole => {
  const a: Point = [b.x, b.y], e: Point = [b.x2, b.y2], u = unit([e[0] - a[0], e[1] - a[1]]), n: Point = [-u[1], u[0]];
  return {sides:[{n, d:dot(n, a) + b.w / 2}, {n:[-n[0], -n[1]], d:-dot(n, a) + b.w / 2}, {n:u, d:dot(u, e)}, {n:[-u[0], -u[1]], d:-dot(u, a)}]};
};
/** The spots where a line `w` wide, from `from` through you, would hit a player at `at`: a wedge
    from `from` around the way to `at`. */
const lineWouldHit = (from: Point, at: Point, w: number): Hole => {
  const v: Point = [at[0] - from[0], at[1] - from[1]], k = Math.hypot(v[0], v[1]);
  const a = Math.asin(Math.min(1, w / 2 / k)), b = Math.atan2(v[1], v[0]);
  // Each edge of the wedge, with its normal pointing out of the wedge.
  const edge = (deg: number, out: number): Side => { const n: Point = [-Math.sin(deg) * out, Math.cos(deg) * out]; return {n, d:dot(n, from)}; };
  return {sides:[edge(b + a, 1), edge(b - a, -1)]};
};
/** True when p is clear of the hole. */
const clearOf = (p: Point, h: Hole): boolean => "q" in h ? dist(p, h.q) >= h.r : h.sides.some(s => dot(s.n, p) >= s.d);
/** Where the ray from c at `deg` is inside the hole, or null if it misses. */
function crossHole(c: Point, deg: number, h: Hole): Stretch | null {
  if ("q" in h) return crossCircle(c, deg, h.q, h.r);
  const u = ray(deg);
  let lo = -Infinity, hi = Infinity;
  for (const s of h.sides) {
    const s0 = dot(s.n, c), s1 = dot(s.n, u);
    if (Math.abs(s1) < 1e-9) { if (s0 >= s.d) return null; continue; }
    const t = (s.d - s0) / s1;
    if (s1 > 0) hi = Math.min(hi, t); else lo = Math.max(lo, t);
  }
  return lo < hi ? [lo, hi] : null;
}
/** The longest stretch of the ray from c at `deg`, up to `to`, outside every hole. */
function clearStretch(c: Point, deg: number, to: number, holes: readonly Hole[]): Stretch | null {
  const parts = holes.reduce((ps: Stretch[], h) => {
    const x = crossHole(c, deg, h);
    return x ? ps.flatMap(([lo, hi]): Stretch[] => [[lo, Math.min(hi, x[0])], [Math.max(lo, x[1]), hi]]).filter(([lo, hi]) => hi - lo > 0.3) : ps;
  }, [[0, to]]);
  return parts.sort((x, y) => (y[1] - y[0]) - (x[1] - x[0]))[0] ?? null;
}
/** The zone `base` (the area within reach(deg) of c along each ray) without the last puddle. The
    last puddle is still on the floor when the tethers and markers resolve: it goes off 0.2
    seconds after Fire Breath (cactbot). `best` is the spot to show when it is clear. `away`
    leaves out more circles and bands. */
function outOfLastPuddle(base: Zone, c: Point, reach: (deg: number) => number, best: Point, away: readonly Hole[] = []): (results: StepResult[]) => Zone {
  return results => {
    const drops = results.flatMap(r => r.drop ? [r.drop] : []), last = drops[drops.length - 1];
    const holes: Hole[] = [...(last ? [{q:last, r:MAJESTIC_PUDDLE.r}] : []), ...away];
    const fn = (p: Point): boolean => inZone(p, base) && holes.every(h => clearOf(p, h));
    const part = (deg: number): Stretch | null => clearStretch(c, deg, reach(deg), holes);
    const degs = Array.from({length:361}, (_x, d) => d);
    // Start from a ray that misses, so the area is drawn as one piece.
    const from = degs.find(d => !part(d)) ?? 0;
    const label = fn(best) ? best : nearestTo(best, fn) ?? best;
    return {fn, label, show:rayArea(c, degs.map(d => d + from), part)};
  };
}
/** How far a ray from the middle of a rectangle runs before it leaves it. */
const rectReach = (rect: RectZone["rect"]) => (deg: number): number => {
  const u = ray(deg), hw = (rect[2] - rect[0]) / 2, hh = (rect[3] - rect[1]) / 2;
  return Math.min(Math.abs(u[0]) > 1e-9 ? hw / Math.abs(u[0]) : Infinity, Math.abs(u[1]) > 1e-9 ? hh / Math.abs(u[1]) : Infinity);
};
/** A zone from a rectangle, without the last puddle (and `away`), best at `best`. */
const rectOutOfLastPuddle = (rect: RectZone["rect"], best: Point, away: readonly Hole[] = []): (results: StepResult[]) => Zone =>
  outOfLastPuddle({rect}, zoneCenter({rect}), rectReach(rect), best, away);

/** How deep the wall strip is where a tether stretches, and how far from a waymark's center a
    marker may stand: the app's choice. */
const WALL_STRIP = 5, WAYMARK_REACH = 6.5;
/** The best tether spot: the north or south wall at `end`, just outside the portal lines, so the
    tether makes room for the others (Hector's video). */
function tetherBest(side: SplitSide, end: SplitEnd, covered: SplitHalf): Point {
  const [x0] = halfX(side, otherHalf(covered)), m = platformMid(side);
  return [x0 === m ? m + WALL_STRIP : m - WALL_STRIP, end === "north" ? WALL_STRIP / 2 : 100 - WALL_STRIP / 2];
}
/** Where a tether stretches: the north or south wall at your end, in the half of the platform
    the portal lines leave safe, far enough from the portal to be stretched. It leaves out the
    lines that go off then (`lines`), and the spots from which your own line, from the portal
    through you, would hit another player at the lineup (`players`). */
function tetherSpot(side: SplitSide, end: SplitEnd, covered: SplitHalf, portal: Point, lines: readonly Band[], players: readonly Point[]): (results: StepResult[]) => Zone {
  const [x0, x1] = halfX(side, otherHalf(covered));
  const [y0, y1] = end === "north" ? [0, WALL_STRIP] : [100 - WALL_STRIP, 100];
  const best = tetherBest(side, end, covered), own = wrathLine(portal, best).w;
  return rectOutOfLastPuddle([x0, y0, x1, y1], best,
    [{q:portal, r:TETHER_STRETCH}, ...lines.map(bandHole), ...players.map(p => lineWouldHit(portal, p, own))]);
}
/** Where a Fire Breath marker stands: the corner of the number waymark at your end that is
    nearest the wall, on the side of the waymark the portal lines leave safe (Hector's video). The
    other tethers' lines pass just by it, so the area leaves them out (the owner's choice). */
function markerSpot(side: SplitSide, end: SplitEnd, covered: SplitHalf, lines: readonly Band[]): (results: StepResult[]) => Zone {
  return rectOutOfLastPuddle(markerRect(side, end, covered), markerCorner(side, end, covered), lines.map(bandHole));
}
/** The box around the waymark's corner where a Fire Breath marker may stand. */
function markerRect(side: SplitSide, end: SplitEnd, covered: SplitHalf): RectZone["rect"] {
  const {p} = WAYMARK[side][end], [h0, h1] = halfX(side, otherHalf(covered));
  const x0 = Math.max(h0, p[0] - WAYMARK_REACH), x1 = Math.min(h1, p[0] + WAYMARK_REACH);
  const [y0, y1] = end === "north" ? [p[1] - WAYMARK_REACH, p[1]] : [p[1], p[1] + WAYMARK_REACH];
  return [x0, y0, x1, y1];
}
/** The best spot of a marker's area, before any puddle drops: the corner, or the nearest spot to
    it that the lines miss. */
function markerBest(side: SplitSide, end: SplitEnd, covered: SplitHalf, lines: readonly Band[]): Point {
  const rect = markerRect(side, end, covered), corner = markerCorner(side, end, covered), holes = lines.map(bandHole);
  const fn = (p: Point): boolean => inZone(p, {rect}) && holes.every(h => clearOf(p, h));
  return fn(corner) ? corner : nearestTo(corner, fn) ?? corner;
}
/** The corner of the number waymark at one end of a platform where a Fire Breath marker stands:
    toward the wall, on the side of the waymark the portal lines leave safe. It sits just off the
    waymark's square (6 units across). */
export const markerCorner = (side: SplitSide, end: SplitEnd, covered: SplitHalf): Point => {
  const {p} = WAYMARK[side][end], safeOuter = covered === "inner";
  const sx = (side === "west") === safeOuter ? -1 : 1, sy = end === "north" ? -1 : 1;
  return [p[0] + sx * 5.5, p[1] + sy * 5.5];
};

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
  pair?: {who: SlotName; walk: boolean};
  /** The end of the platforms the side portal lines' portals stand at (random each round). North
      when left out: where BossMod starts the lines. */
  lineEnd?: SplitEnd;
}

/** The tethers of the other players at the lineup. Each platform has two tethered players, one
    at each end, each stretched from a portal on the other side, at the opposite end. */
function otherTethers(r: SplitRound): Overlay[] {
  return othersAtLineup(r).map(({p, portal}): Overlay => ({t:"tether", x:portal[0], y:portal[1], x2:p[0], y2:p[1]}));
}
/** Each other tethered player at the lineup: who, where, and their tether's portal. */
function othersAtLineup(r: SplitRound): {who: SlotName; p: Point; portal: Point}[] {
  const spots = SIDES.flatMap(sd => ENDS.map(e => ({sd, e}))).filter(({sd, e}) => !(r.tether && sd === r.side && e === r.end));
  return spots.flatMap(({sd, e}) => {
    const who = whoAt(r.plan, {side:sd, end:e}, true);
    if (!who) return [];
    return [{who, p:tetherBest(sd, e, sd === r.side ? r.covered : otherHalf(r.covered)), portal:portalAt(otherSide(sd), otherEnd(e), r.endsSide)}];
  });
}
/** The other players' tethers going off (Majestic Meteowrath): a line from each portal through
    its player. They must miss you. Drawn faint, so your own line and your spot read first (the
    owner, issue 151). */
const otherWraths = (r: SplitRound): Band[] => othersAtLineup(r).map(({p, portal}) => ({...wrathLine(portal, p), faint:true}));
/** Every tether's line at the lineup, yours too when you have one, with each player at the best
    spot. */
const allWraths = (r: SplitRound): Band[] =>
  [...(r.tether ? [wrathLine(portalAt(otherSide(r.side), otherEnd(r.end), r.endsSide), tetherBest(r.side, r.end, r.covered))] : []), ...otherWraths(r)];
/** Where each Fire Breath marker stands at the lineup, you too without a tether: the best spot
    by the number waymark at its end, clear of the tethers' lines. In the order of SIDES, then
    ENDS. */
function markerSpots(r: SplitRound): {sd: SplitSide; e: SplitEnd; p: Point}[] {
  // A round is built often and the spots take a while to find, so each pattern is found once.
  const key = [r.tether, r.side, r.end, r.covered, r.endsSide].join(), known = MARKER_SPOTS.get(key);
  if (known) return known;
  const spots = SIDES.flatMap(sd => ENDS.map(e => ({sd, e, p:markerBest(sd, e, sd === r.side ? r.covered : otherHalf(r.covered), allWraths(r))})));
  MARKER_SPOTS.set(key, spots);
  return spots;
}
const MARKER_SPOTS = new Map<string, {sd: SplitSide; e: SplitEnd; p: Point}[]>();
/** Where each Fire Breath marker other than you stands at the lineup. With a tether you have no
    marker, so all four stand there. */
const markersAtLineup = (r: SplitRound): Point[] => markersWho(r).map(({p}) => p);
/** The other markers at the lineup: who, and where. */
const markersWho = (r: SplitRound): {who: SlotName | undefined; p: Point}[] =>
  markerSpots(r).filter(({sd, e}) => r.tether || sd !== r.side || e !== r.end).map(({sd, e, p}) => ({who:whoAt(r.plan, {side:sd, end:e}, false), p}));
/** The markers' Fire Breath: a line from the boss through each marked player. */
const otherBreaths = (r: SplitRound): Band[] => markersAtLineup(r).map(p => fireBreath(CENTER, p));
/** The other markers at the lineup: the players with no tether, other than you, each with its
    Fire Breath. Drawn faint, so your own line and your spot read first (the owner, issue 151). */
function otherMarkers(r: SplitRound): Overlay[] {
  return markersWho(r).map(({p}) => ({...fireBreath(CENTER, p), faint:true}));
}
/** Your own Fire Breath, without a tether: through your best spot. */
const yourBreath = (r: SplitRound): Band => {
  const mine = markerSpots(r).find(({sd, e}) => sd === r.side && e === r.end);
  return fireBreath(CENTER, mine ? mine.p : markerCorner(r.side, r.end, r.covered));
};

/** Why a lineup spot at p is not correct, as one sentence, for the screen after an incorrect click:
    the wrong platform or end, the third puddle, the portal lines, another marker's Fire Breath or
    another tether's line, or (with a tether) a tether that is not stretched. Undefined when none
    of these says it. */
function lineupWhyNot(r: SplitRound, portal: Point | null): (p: Point, results: StepResult[]) => string | undefined {
  return (p, results) => {
    const [x0, x1] = PLATFORM_X[r.side];
    if (p[0] < x0 || p[0] > x1) return "That is not your platform.";
    if (r.end === "north" ? p[1] > 50 : p[1] < 50) return "Your end is the " + r.end + " end.";
    const puddle = results.at(-1)?.drop;
    if (puddle && dist(p, puddle) < MAJESTIC_PUDDLE.r) return "The third puddle is still there.";
    if (portalLines(r.side, r.covered).some(o => o.t === "lane" && attackHits(o, p))) return "The portal lines hit you there.";
    const breath = markersWho(r).find(m => attackHits(fireBreath(CENTER, m.p), p));
    if (breath?.who) return breath.who + "'s Fire Breath hits you there.";
    const line = othersAtLineup(r).find(o => attackHits(wrathLine(o.portal, o.p), p));
    if (line) return line.who + "'s tether line hits you there.";
    if (!portal) return inZone(p, {rect:markerRect(r.side, r.end, r.covered)}) ? undefined : "Stand at waymark " + WAYMARK[r.side][r.end].n + "'s wall-side corner.";
    if (!isStretched(portal, p)) return "Your tether is not stretched there.";
    if (Math.min(p[1], 100 - p[1]) > WALL_STRIP) return "Go right up to the " + r.end + " wall.";
    // Your own line runs from your portal through you: it must miss the other players.
    const own = wrathLine(portal, tetherBest(r.side, r.end, r.covered)).w;
    const players = [...othersAtLineup(r).map(o => ({who:o.who, p:o.p})), ...markersWho(r)];
    const hit = players.find(o => o.who && !clearOf(p, lineWouldHit(portal, o.p, own)));
    return hit ? "From there, your tether line hits " + hit.who + "." : undefined;
  };
}

/* Where the others stand through a round (Hector's video, 13:35 to 15:15): the tethered ones a
   step back and the markers in close for Fire Breath; everyone in close for the first puddle; then
   in pairs toward their end, one tethered and one marker; then each tethered player at the wall
   and each marker by their waymark. Your pair is the other player of your quadrant. Where in a
   spot each stands, so every mark shows, is the app's choice. `knocked` is the end the towers
   threw you to, and `mate` with you: your tower mate, when neither of you has a tether (roundPair). */
function roundParty(s: SlotName, r: SplitRound, knocked: SplitEnd, mate?: SlotName): {you: Point; start: Partial<Record<SlotName, Point>>; wait: PartySpots; first: PartySpots; puddle: (k: number) => PartySpots; lineup: PartySpots} {
  const others = SLOT_NAMES.filter(x => x !== s), mine = r.plan[s];
  const thrown = (x: SlotName): SplitEnd => x === s || x === mate ? knocked : r.plan[x].end;
  /** Where the towers threw a player: in their quadrant, toward its end. */
  const landed = (x: SlotName): Point => inPair(x, [platformMid(r.plan[x].side), thrown(x) === "north" ? 20 : 80]);
  const pair = (x: SlotName): boolean => r.plan[x].side === mine.side && r.plan[x].end === mine.end;
  const y = (e: SplitEnd): number => e === "north" ? 45 : 55;
  const by = (at: (x: SlotName) => PartySpot): PartySpots => Object.fromEntries(others.map(x => [x, at(x)]));
  /** The pair of quadrant q: its tethered player on the spot, its marker beside them. */
  const inPair = (x: SlotName, p: Point): Point => r.plan[x].tether ? p : stackedAt(x, p);
  const strip = (sd: SplitSide): number => (INNER_STRIP[sd][0] + INNER_STRIP[sd][1]) / 2;
  const lineup = new Map<SlotName, Point>([...othersAtLineup(r).map(o => [o.who, o.p] as const),
    ...markersWho(r).flatMap(m => m.who ? [[m.who, m.p] as const] : [])]);
  return {
    you:landed(s),
    start:Object.fromEntries(others.map(x => [x, landed(x)])),
    wait:by(x => [zoneCenter(r.plan[x].tether ? SPLIT_BACK[r.plan[x].side] : SPLIT_INNER[r.plan[x].side])[0], y(r.plan[x].end)]),
    first:by(x => r.plan[x].side === mine.side ? "you" : stackedAt(x, zoneCenter(SPLIT_INNER[r.plan[x].side]))),
    puddle:k => by(x => pair(x) ? "you" : inPair(x, [strip(r.plan[x].side), 50 + (r.plan[x].end === "north" ? -1 : 1) * k * (MAJESTIC_PUDDLE.r + 1)])),
    lineup:by(x => lineup.get(x) ?? zoneCenter(SPLIT_INNER[r.plan[x].side])),
  };
}

/** One round of tethers and Fire Breath markers, on your platform, ending at your end. Without a
    tether you bait Fire Breath and get a marker. */
export function splitRound(s: SlotName, r: SplitRound): Scene {
  const {tether, side, end, covered} = r, wm = WAYMARK[side][end], next = splitPuddleAfter(side, end);
  const far = otherSide(side), toward = otherEnd(end), portal = portalAt(far, toward, r.endsSide);
  // Your end changes each round, so a tag marks it from the first puddle on. Its spot is the app's.
  const yourEnd: Overlay = {t:"tag", x:platformMid(side), y:end === "north" ? 10 : 90, s:"YOUR END"};
  const pair = tether ? undefined : r.pair, knocked = pair?.walk ? otherEnd(end) : end;
  const whyEnd = tether ? "Your end is away from your portal."
    : pair ? (pair.walk ? `${pair.who} stayed at the other end, so you took this one.` : `${pair.who} walked to the other end.`)
    : "Your end is where you got knocked.";
  // Before your first answer you stand where the towers threw you, like the others.
  const party = roundParty(s, r, knocked, pair?.who);
  const you: Extract<Overlay, {t: "mark"}> = {t:"mark", x:party.you[0], y:party.you[1], l:s, r:markRole(partyOf(s).role)};
  return {setup:[tether ? "You have a tether. You are on the " + side + " platform." : "No tether. You are on the " + side + " platform.",
      tether ? "Your portal is on the " + far + " side, toward the " + toward + "."
        : pair ? `${pair.who} has no tether either: you were both knocked to the ${knocked} end.` : "You got knocked to the " + end + " end.",
      ...(pair ? [pair.walk ? `${pair.who} stays there, so you walk to the ${end} end.` : `${pair.who} walks to the ${otherEnd(end)} end, so you stay.`,
        "No fixed rule: show where you go with body language."] : []),
      "Three puddles drop on the party, one after another."], ordered:true,
    split:true, boss:BOSS, overlays:portalsOf(r.endsSide), ...(tether ? {tether:{portal, you}} : {}), party:{slot:s, start:{...party.start, [s]:party.you}},
    steps:[
      ...(tether
        ? [{q:"Where do you wait for the Fire Breath markers?", z:SPLIT_BACK[side], party:party.wait,
          a:["A step back from the middle of the platform's inner edge.", "Fire Breath marks the four players closest to the boss."]},
          {q:"Where do you bait the first puddle?", z:SPLIT_INNER[side], drop:MAJESTIC_PUDDLE, cue:[yourEnd], party:party.first,
            a:["In close, at the middle of the platform's inner edge.", "Bait the puddles with the party."]}]
        : [{q:"No tether. Where do you go?", z:SPLIT_INNER[side], drop:MAJESTIC_PUDDLE, cue:[yourEnd], party:party.first,
          a:["In close, at the middle of the platform's inner edge.", "Bait Fire Breath and the first puddle there."]}]),
      {q:"Second puddle?", zf:next, drop:MAJESTIC_PUDDLE, party:party.puddle(1),
        a:["Just outside the first puddle, toward the " + end + " end.", whyEnd, "Stay tight against the inner edge."]},
      {q:"Third puddle?", zf:next, drop:MAJESTIC_PUDDLE, party:party.puddle(2),
        a:["Just outside the second puddle, toward the " + end + " end again.", "Stay tight against the inner edge."]},
      tether
        ? {q:"The portal lines cover half of each platform. Where do you stretch your tether?", zf:tetherSpot(side, end, covered, portal, [...otherWraths(r), ...otherBreaths(r)], [...othersAtLineup(r).map(o => o.p), ...markersAtLineup(r)]),
          // Your own line goes through you, as it should; the others' lines and Fire Breath must miss you.
          whyNot:lineupWhyNot(r, portal), cue:portalLinePortals(side, covered, r.lineEnd ?? "north"), reveal:[...portalLines(side, covered), wrathLine(portal, tetherBest(side, end, covered)), ...otherWraths(r), ...otherTethers(r), ...otherMarkers(r)], hits:[...otherWraths(r), ...otherBreaths(r)], party:party.lineup,
          a:["The " + end + " wall, just outside the portal lines.", "That end is away from your portal.", PORTAL_LINES_WHY, "Stay out of the third puddle."]}
        : {q:"The portal lines cover half of each platform. You have a marker. Where do you stand?", zf:markerSpot(side, end, covered, [...otherWraths(r), ...otherBreaths(r)]),
          // Your own Fire Breath goes through you, as it should; the others' lines must miss you.
          whyNot:lineupWhyNot(r, null), cue:portalLinePortals(side, covered, r.lineEnd ?? "north"), reveal:[...portalLines(side, covered), yourBreath(r), ...otherWraths(r), ...otherTethers(r), ...otherMarkers(r)], hits:[...otherWraths(r), ...otherBreaths(r)], party:party.lineup,
          a:["The wall-side corner of waymark " + wm.n + ", out of the portal lines.", PORTAL_LINES_WHY, "Stay out of the third puddle."]}],
    rule:SPLIT_ROUND_RULE};
}

/* The Arena Split towers. Each one knocks the players in it 23 yalms straight away from its
   middle (TOWER_KNOCKBACK, BossMod), so where you stand in it decides where you land (Hector's
   video, 13:08). To cross, stand on the side facing the other platform. To stay, stand on the
   side facing the platform's middle: you land at its other end. */
/** Where a tower must send you: across to the other platform, or along yours to its other end. */
export type Knock = "across" | "along";
/** The way a tower at (side, end) knocks you, as a unit vector. */
const knockDir = (side: SplitSide, end: SplitEnd, knock: Knock): Point =>
  knock === "across" ? [side === "west" ? 1 : -1, 0] : [0, end === "north" ? 1 : -1];
/** A tether ends on the platform across from its portal. So it needs the knockback across only
    when its portal is on your own side; when the portal is already across, you stay. */
const knockFor = (side: SplitSide, portal: Point | null): Knock =>
  portal && (portal[0] < 50 ? "west" : "east") === side ? "across" : "along";
/** The part of the tower at (side, end) that sends you `knock`: the spots from which the
    knockback, straight out from the tower's middle, lands you on the right platform. From the
    SW tower, to cross that is about straight east, or a little north-east; further round, the
    knockback throws you off the arena or into the gap. */
function towerHalf(side: SplitSide, end: SplitEnd, knock: Knock): Zone {
  // It depends only on these three, and it takes a while to build, so each is built once.
  const key = side + end + knock, known = TOWER_ZONES.get(key);
  if (known) return known;
  const zone = buildTowerHalf(side, end, knock);
  TOWER_ZONES.set(key, zone);
  return zone;
}
const TOWER_ZONES = new Map<string, Zone>();
function buildTowerHalf(side: SplitSide, end: SplitEnd, knock: Knock): Zone {
  const c = SPLIT_TOWER[side][end], d = knockDir(side, end, knock);
  const fn = (p: Point): boolean => { const r = dist(p, c); return r >= TOWER_CORE && r <= TOWER_R && landsWell(side, end, knock, knockedFrom(c, p)); };
  // Each ray from the middle: the stretch of it that lands you where you need to go.
  const part = (deg: number): Stretch | null => {
    const ok = Array.from({length:41}, (_x, i) => TOWER_CORE + (TOWER_R - TOWER_CORE) * i / 40).filter(r => fn(polar(deg, r, c)));
    return ok.length ? [ok[0], ok[ok.length - 1]] : null;
  };
  const degs = Array.from({length:360}, (_x, i) => i), from = degs.find(g => !part(g)) ?? 0;
  const best = addVec(c, d, TOWER_R / 2);
  return {fn, label:fn(best) ? best : nearestTo(best, fn) ?? best, show:rayArea(c, degs.map(g => g + from), part)};
}
/** Where a tower at c knocks a player standing at p: TOWER_KNOCKBACK straight away from c. */
const knockedFrom = (c: Point, p: Point): Point => thrownTo(c, TOWER_KNOCKBACK, p);
/** How close to a platform's edge a landing may be, and how far out from a tower's middle a
    spot must be to have a clear way out: the app's choice. */
const LAND_MARGIN = 2.5, TOWER_CORE = 1;
/** True when a landing at q is where `knock` must send you from the tower at (side, end): on the
    other platform, or on yours at its other end. Off the platforms you fall. */
function landsWell(side: SplitSide, end: SplitEnd, knock: Knock, q: Point): boolean {
  const [x0, x1] = PLATFORM_X[knock === "across" ? otherSide(side) : side];
  if (q[0] < x0 + LAND_MARGIN || q[0] > x1 - LAND_MARGIN || q[1] < LAND_MARGIN || q[1] > 100 - LAND_MARGIN) return false;
  return knock === "across" || (end === "north" ? q[1] > 50 : q[1] < 50);
}
/** A lineup spot after Flatliner: the south end of a platform (healers and melee), or the north end
    (tanks and ranged). */
export const lineupZone = (side: SplitSide, end: SplitEnd = "south"): RectZone =>
  ({rect:end === "south" ? [PLATFORM_X[side][0], 52, PLATFORM_X[side][1], 92] : [PLATFORM_X[side][0], 8, PLATFORM_X[side][1], 48]});
/** Where a player stands at the lineup: their pair's spot, the support in the middle of it and the
    DPS beside them (Hector's video, 12:23: "stay roughly in pairs"). */
export const lineupSpot = (x: SlotName): Point => {
  const q = firstTower(x), c = zoneCenter(lineupZone(q.side, q.end));
  return isSupport(x) ? c : stackedAt(x, c);
};
/** Where a player stands before Flatliner, so it throws them to their lineup spot. */
export const flatlinerSpotOf = (x: SlotName): Point => {
  const q = firstTower(x), z = flatlinerSpot(q.side, q.end), c = "fn" in z ? z.label : zoneCenter(z);
  return isSupport(x) ? c : stackedAt(x, c);
};
/** Before Flatliner: the spots up to max melee from which its knockback, straight out from the
    arena's center, lands you in your lineup spot. The best one lands you in its middle. */
export function flatlinerSpot(side: SplitSide, end: SplitEnd = "south"): Zone {
  const known = FLATLINER_ZONES.get(side + end);
  if (known) return known;
  const [x0, y0, x1, y1] = lineupZone(side, end).rect;
  const lands = (q: Point): boolean => q[0] >= x0 + LAND_MARGIN && q[0] <= x1 - LAND_MARGIN && q[1] >= y0 && q[1] <= y1;
  const fn = (p: Point): boolean => { const r = dist(p, CENTER); return r > 0.5 && r <= MELEE_R && lands(thrownTo(CENTER, FLATLINER_KNOCKBACK, p)); };
  const part = (deg: number): Stretch | null => {
    const ok = Array.from({length:41}, (_x, i) => MELEE_R * i / 40).filter(r => fn(polar(deg, r, CENTER)));
    return ok.length ? [ok[0], ok[ok.length - 1]] : null;
  };
  const degs = Array.from({length:360}, (_x, i) => i), from = degs.find(g => !part(g)) ?? 0;
  const mid = zoneCenter(lineupZone(side, end)), best = addVec(CENTER, unit([mid[0] - 50, mid[1] - 50]), dist(mid, CENTER) - FLATLINER_KNOCKBACK);
  const zone: Zone = {fn, label:fn(best) ? best : nearestTo(best, fn) ?? best, show:rayArea(CENTER, degs.map(g => g + from), part)};
  FLATLINER_ZONES.set(side + end, zone);
  return zone;
}
const FLATLINER_ZONES = new Map<string, Zone>();
/** "east", "south"...: the way a unit vector points. */
const way = (d: Point): string => d[0] > 0.5 ? "east" : d[0] < -0.5 ? "west" : d[1] > 0 ? "south" : "north";
/** The answer for a tower: which side of it, and why. */
function towerAnswer(side: SplitSide, end: SplitEnd, knock: Knock, tether: boolean): Lines {
  const at = "The " + way(knockDir(side, end, knock)) + " side of the " + quadrant(side, end) + " tower";
  if (knock === "across") return [at + ", facing the other platform.", "Your tether's portal is on your side: get knocked across."];
  return [at + ", facing the platform's middle.",
    tether ? "Your tether's portal is already across: stay on this platform." : "No tether: stay, and land at the other end."];
}
const TOWER_RULE: Lines = ["A tower knocks you straight away from its middle.", "Tether, portal on your side: stand facing the other platform.",
  "Tether, portal already across: stand facing the platform's middle.", "No tether: stand facing the platform's middle."];

/** The first towers: your light party's tower, at your role's end (Hector No Buddies). With a
    tether, it runs from its portal to you from the start, so you see before the knockback which
    way to go. In the full fight the tethers come with the towers (cactbot's "--tethers--"). */
export function firstTowersScene(s: SlotName, tether: {portal: Point} | null, plans?: SplitPlans): Scene {
  const home = homeSide(s), end = firstTowerEnd(s), at = SPLIT_TOWER[home][end], knock = knockFor(home, tether?.portal ?? null);
  const mark: Extract<Overlay, {t: "mark"}> = {t:"mark", x:at[0], y:at[1], l:s, r:markRole(partyOf(s).role)};
  // Everyone soaks their first tower and lands where they resolve the first round.
  const you1: Quad = knock === "across" ? {side:otherSide(home), end} : {side:home, end:otherEnd(end)};
  const r1 = (plans ?? splitPlans(s, tether !== null, you1, randomPath(s, tether !== null).you2)).r1;
  const towers = towerParty(s, firstTowers(), x => x === s ? you1 : r1[x]);
  return {setup:["Four towers appear: two on each platform.", "Every player soaks a tower.", tether ? "You have a tether this time." : "No tether this time."],
    split:true, boss:BOSS, overlays:[...SPLIT_TOWERS, ...(tether ? [{t:"portal", x:tether.portal[0], y:tether.portal[1], vert:false} as const] : [])],
    ...(tether ? {tether:{portal:tether.portal, you:mark}} : {}),
    // Each player starts at their tower, as the lineup left them (Hector's video, 12:53). You start
    // in its middle, your tether's end, which is in neither half: your lineup spot can be in the answer.
    party:{slot:s, start:{...Object.fromEntries(SLOT_NAMES.filter(x => x !== s).map(x => [x, lineupSpot(x)])), [s]:at}},
    steps:[{q:"Where in your tower do you stand?", zf:() => towerHalf(home, end, knock), knock:{from:at, dist:TOWER_KNOCKBACK}, ...towerReveal(home, end, knock),
      party:towers.party, partyKnock:towers.from,
      a:[...towerAnswer(home, end, knock, tether !== null), bySlot(s, {H1:"Your tower is the SW one, with M1.", H2:"Your tower is the SE one, with M2.", M1:"Your tower is the SW one, with H1.", M2:"Your tower is the SE one, with H2.",
        R1:"Your tower is the NW one, with MT.", R2:"Your tower is the NE one, with OT.",
        MT:"Your tower is the NW one, with R1.", OT:"Your tower is the NE one, with R2."})]}],
    rule:TOWER_RULE};
}

/** The second towers: soak the tower in the quadrant where you ended the first round. With a
    tether, it runs from its portal to your mark. */
export function splitTowers(s: SlotName, side: SplitSide, end: SplitEnd, tether: {portal: Point} | null, plans?: SplitPlans): Scene {
  const mark = lastSpot(s, side, end), knock = knockFor(side, tether?.portal ?? null);
  const mine = tether && mark.t === "mark" ? {portal:tether.portal, you:mark} : undefined;
  // Everyone soaks the tower where they ended the first round, and lands where they resolve the second.
  const you2: Quad = knock === "across" ? {side:otherSide(side), end} : {side, end:otherEnd(end)};
  const {r1, r2} = plans ?? splitPlans(s, tether === null, {side, end}, you2);
  const towers = towerParty(s, r1, x => x === s ? you2 : r2[x]);
  return {setup:["Four towers again, one in each quadrant.", tether ? "You have a tether this time." : "No tether this time."],
    split:true, boss:BOSS,
    // With a tether, your mark is the tether's end, drawn with it.
    overlays:mine ? [...SPLIT_TOWERS, {t:"portal", x:mine.portal[0], y:mine.portal[1], vert:false}] : [...SPLIT_TOWERS, mark],
    ...(mine ? {tether:mine} : {}), party:{slot:s, start:{...cornersAfter(s, r1), [s]:[mark.x, mark.y]}},
    steps:[{q:"Which tower, and which side of it?", zf:() => towerHalf(side, end, knock), knock:{from:SPLIT_TOWER[side][end], dist:TOWER_KNOCKBACK}, ...towerReveal(side, end, knock),
      party:towers.party, partyKnock:towers.from,
      a:[...towerAnswer(side, end, knock, tether !== null), "Your tower is in the quadrant you ended in."]}],
    rule:["Towers: the quadrant you ended the last tethers and markers in.", ...TOWER_RULE]};
}

/** How many times Massive Meteor hits: cactbot's "Massive Meteor x5". */
const MASSIVE_HITS = 5;
/** Who has Massive Meteor's stack marker on your platform, and at which end they stand. */
export interface StackWearer { who: SlotName; end: SplitEnd }
/** The stack marker goes on one of the four players of each platform: on you one time in four.
    After the swaps any of the others can be on your platform with you. Random. */
export function randomStackWearer(s: SlotName, plan: SplitPlan): StackWearer {
  const mates = SLOT_NAMES.filter(x => plan[x].side === plan[s].side);
  const who = mates[Math.floor(random() * mates.length)];
  return {who, end:plan[who].end};
}

/** Massive Meteor: the four players on a platform stack in close, at the middle of its inner edge.
    The stack goes on one player of each platform and hits five times. Before it, the player with
    the marker stands near the outer corner of one end, where the last towers left them, with
    room for the marker's arrows: the app's choice. */
export function massiveScene(s: SlotName, side: SplitSide, w: StackWearer, plan: SplitPlan): Scene {
  const you = w.who === s, IN = 8;
  // The four on each platform stack in close at its inner edge (Hector's video, 16:40).
  const party = partyBy(s, x => plan[x].side === side ? "you" : stackedAt(x, zoneCenter(SPLIT_INNER[plan[x].side])));
  const on: Extract<Overlay, {t: "mark"}> = {t:"mark", x:side === "west" ? PLATFORM_X.west[0] + IN : PLATFORM_X.east[1] - IN, y:w.end === "north" ? IN : 100 - IN,
    l:w.who, r:markRole(partyOf(w.who).role)};
  return {setup:["Massive Meteor: a five-hit stack on one player of each platform.", "You are on the " + side + " platform.",
      you ? "You have the stack marker." : w.who + " has the stack marker."],
    // You start where the last tethers and markers left you: in your quadrant's corner, or with the marker.
    split:true, boss:BOSS, overlays:[], headMark:{on, you, n:MASSIVE_HITS},
    party:{slot:s, start:{...cornersAfter(s, plan), [s]:you ? [on.x, on.y] : quadCorner(plan[s], plan[s].tether)}},
    steps:[{q:"Where do you stack?", z:SPLIT_INNER[side], party,
      a:["In close, at the middle of the platform's inner edge.", "All four on the platform stack, so the melee can hit the boss.", ...byRole(s, {Healer:["Both healers may end on one platform: stay near the middle."], Melee:[], Ranged:[], Tank:[]})],
      // You take the stack on purpose, so it is not an attack you must miss. The player with the
      // marker came to the stack with the others, and it goes off on them.
      revealAt:p => {
        const [x, y] = you ? p : stackedAt(w.who, p);
        return [massiveMeteor([x, y]), {t:"stackMark", x, y, n:MASSIVE_HITS}];
      }, hits:[]}],
    rule:massiveRule(s)};
}

/** Arcadion Avalanche: the boss faces one platform and grabs it. The towers knock you to the
    other platform, behind him. He turns to it over the north or the south side and slams the
    platform down on most of it; the far end, away from his turn, is safe (wtfdig). */
/* The slam (cactbot names its four casts by the safe corner: "NE Safe", "SW Safe"...). BossMod
   gives a 40 x 40 yalm rect with no origin or angle, so the shape is the app's choice, from the
   telegraph in FFXIVSiggy's video (https://youtu.be/TWoeJotgc3U, 8:07) as the owner read it: its
   edge runs from the platform's far corner closest to the boss to the outer wall, AVALANCHE_CUT
   in from the far end (10 yalms, about 27 degrees). The far outer corner is safe. */
const AVALANCHE_CUT = 25;

export function avalancheScene(s: SlotName, side: SplitSide, end: SplitEnd, face: SplitSide, swing: SplitEnd, plan?: SplitPlan): Scene {
  const back = otherSide(face), safe = otherEnd(swing), wm = WAYMARK[back][safe], mine = lastSpot(s, side, end);
  // Everyone soaks the tower of their quadrant and lands on the back platform (Hector's video, 17:00).
  const r2 = plan ?? splitPlans(s, random() < 0.5, randomPath(s).you1, {side, end}).r2;
  const land = (q: Quad): Quad => q.side === back ? {side:back, end:otherEnd(q.end)} : {side:back, end:q.end};
  const towers = towerParty(s, {...r2, [s]:{side, end, tether:false}}, x => land(x === s ? {side, end} : r2[x]));
  const f = face === "west" ? 270 : 90, dir = (f === 270) === (swing === "north") ? 1 : -1;
  // His turn: half a circle around him, 17 units out, with an arrowhead at its end. The app's choice.
  const turn: Overlay[] = [{t:"turn", x:50, y:50, r:17, from:f, to:f + dir * 180}];
  // Your platform's edges: the inner one by the boss, the outer one at the wall, the far end
  // away from his turn and the near end.
  const [x0, x1] = PLATFORM_X[back], inner = back === "west" ? x1 : x0, outer = back === "west" ? x0 : x1;
  const far = safe === "north" ? 0 : 100, near = 100 - far, cut = safe === "north" ? AVALANCHE_CUT : 100 - AVALANCHE_CUT;
  const tri: Point[] = [[inner, far], [outer, far], [outer, cut]];
  const corner: Zone = {fn:p => attackHits({t:"poly", pts:tri}, p), label:[(inner + 2 * outer) / 3, (2 * far + cut) / 3], show:[{poly:tri}]};
  // The slam: the rest of your platform.
  const slam: Overlay = {t:"poly", pts:[[inner, far], [outer, cut], [outer, near], [inner, near]]};
  return {setup:["Towers appear, one in each quadrant.", "The boss faces the " + face + " platform: he grabs it.", "Then he turns and slams the platform down."], ordered:true,
    // The towers go off at the first step, and the platform he grabs is gone once he throws it.
    split:true, gone:{side:face, after:1}, boss:{x:50, y:50, f}, overlays:[...SPLIT_TOWERS.map(o => ({...o, until:0})), mine],
    party:{slot:s, start:{...cornersAfter(s, r2), [s]:[mine.x, mine.y]}},
    steps:[
      {q:"Which tower, and which side of it?", party:towers.party, partyKnock:towers.from, zf:() => towerHalf(side, end, side === back ? "along" : "across"), knock:{from:SPLIT_TOWER[side][end], dist:TOWER_KNOCKBACK}, ...towerReveal(side, end, side === back ? "along" : "across"),
        a:[side === back
          ? "The " + way(knockDir(side, end, "along")) + " side of the " + quadrant(side, end) + " tower: stay on this platform."
          : "The " + way(knockDir(side, end, "across")) + " side of the " + quadrant(side, end) + " tower: get knocked across.",
        "Your tower is in the quadrant you ended in.", "End on the " + back + " platform, behind him."]},
      {q:"He turns over the " + swing + " side. Where do you go?", z:corner, cue:turn,
        a:["The " + (safe === "north" ? "N" : "S") + (back === "west" ? "W" : "E") + " corner of the " + back + " platform, past waymark " + wm.n + ", at the outer wall.",
          "He turns from the " + swing + ", so go to the other end.",
          "Then step inside the square before Crown of Arcadia."],
        reveal:[slam], hits:[slam], party:partyBy(s, () => "you")}],
    rule:AVALANCHE_RULE};
}
