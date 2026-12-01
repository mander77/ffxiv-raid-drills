// Ecliptic Stampede, for every role (the puddles, the towers and tethers, the fireballs), and
// Heartbreak Kick.

import { addVec, DEG, dist, inArena, inZone, unit } from "../../../../geometry";
import { stackedAt } from "../../../../lib/partyRoute";
import { random, shuffle } from "../../../../lib/random";
import { restSpot } from "../../../../lib/rest";
import { assertEveryKey, byLp, byRole } from "../../../../lib/slots";
import { markRole, partyOf } from "../../../../party";
import type { CircleZone, Lines, Overlay, PartySpot, PartySpots, Point, RectZone, Scene, SlotName, Step, StepResult, Zone } from "../../../../types";
import { ATOMIC_PUDDLE, atomicPuddle, eclipticWrath, eclTowerHit, FOUR_WAY_HALF, fourWayFireball, HITBOX, kickTower, MELEE_R, pairTower, proximityDot, REACH, soloTower, TANK_TOWER_R, TOWER_R, towerHit, twoWayFireball } from "../attacks";
import { FOUR_WAY_RULE, kickRule, TWO_WAY_RULE } from "../rules";
import { asLine, ECL_MELEE_WAIT, ECL_START_AT, ECL_TOWER_WAY, spotOf, TWO_WAY_MELEE_SIDE } from "../spots";
import { crossCircle, cutOut, nearestTo, rayArea, type Stretch, toEdge } from "./areas";
import { BOSS, CENTER, POINT_AT, partyBy, SLOT_NAMES } from "./shared";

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
  north:[[75, 5], [60, 5], [45, 5], [30, 5], [43.5, 18], [56.5, 18]],
  south:[[25, 95], [40, 95], [55, 95], [70, 95], [56.5, 82], [43.5, 82]]
};
/** Where the two Mammoth Meteor proximity AoEs land: two opposite intercards (cactbot's
    "R11S Mammoth Meteor"). */
export type EclMeteors = "nw-se" | "ne-sw";
export const ECL_METEORS: readonly EclMeteors[] = ["nw-se", "ne-sw"];
/** Your puddles' six spots along your wall, in the order you drop them. */
export const wallSpots = (wall: EclWall, m: EclMeteors): Point[] =>
  WALL_SPOTS_NW_SE[wall].map(([x, y]): Point => m === "nw-se" ? [x, y] : [100 - x, y]);
/** Both walls' fire puddles, once every one is down. */
const allPuddles = (m: EclMeteors): Overlay[] => [...wallSpots("north", m), ...wallSpots("south", m)].map(atomicPuddle);
/** Where you wait by the boss after your puddles, while the others soak the towers: NW of him
    from the north wall, NE from the south wall, 5 units out. The four tether lines leave only
    about 8 units around the middle clear, so the whole circle stays inside that (the owner's
    choice; the spot is the app's). */
const ECL_WAIT: Record<EclWall, CircleZone> = {north:{c:POINT_AT(315, 5), r:3.5}, south:{c:POINT_AT(45, 5), r:3.5}};
/** Where a marked player baits Four-way Fireball, by the boss: NW from the north wall, NE from the
    south wall, further out than the wait spot. The app's choice. */
const FOUR_WAY_NEAR: Record<EclWall, CircleZone> = {north:{c:[43, 43], r:5.5}, south:{c:[57, 43], r:5.5}};
/** The Ecliptic towers in the Learn card's example: tank towers NE and SE, two-player towers NW
    and SW. The spots change from pull to pull; these are the app's example. */
const ECL_TOWERS: Point[] = [[72, 28], [72, 72], [28, 28], [28, 72]];
/** The middle of an Ecliptic tower: where a two-player tower's healer or ranged stands, dead
    center, so its tether goes to them. No fire puddle may reach into it. A whole tower cannot
    stay clear: a puddle and a tower are 22.5 units across together, and the six puddles leave no
    room for that. The app's choice (the owner's OK). */
export const ECL_SOAK_R = 4;
/** How far your two inner puddles may go from your wall, and from the north-south line through
    the middle (so they stay clear of the corners). The app's choice: the owner wants them only
    clear of the corners and of the middle of each tower. */
const INNER_DEPTH = 30, INNER_HALF_W = 25;

/* Your fifth and sixth Ecliptic puddles: anywhere just inside your wall puddles, clear of the
   corners, clear of the middle of each tower, and clear of every puddle you dropped. Together
   the six puddles end up as a triangle against the wall. `best` is the app's example spot. The
   map draws the area as rays from the boss, with the towers' middles and the puddles cut out. */
function innerPuddle(wall: EclWall, best: Point): (results: StepResult[]) => Zone {
  const north = wall === "north";
  return results => {
    const holes = [...ECL_TOWERS.map(q => ({q, r:ECL_SOAK_R + ATOMIC_PUDDLE.r})),
      ...results.flatMap(r => r.drop ? [{q:r.drop, r:ATOMIC_PUDDLE.r}] : [])];
    const fn = (p: Point): boolean => inArena(p) && Math.abs(p[0] - 50) <= INNER_HALF_W
      && (north ? p[1] <= INNER_DEPTH : p[1] >= 100 - INNER_DEPTH) && holes.every(h => dist(p, h.q) > h.r);
    const part = (deg: number): Stretch | null => {
      const cos = Math.abs(Math.cos(deg * DEG)), sin = Math.abs(Math.sin(deg * DEG));
      const far = Math.min(toEdge(CENTER, deg), sin > 1e-9 ? INNER_HALF_W / sin : Infinity);
      return cutOut([[(50 - INNER_DEPTH) / cos, far]], CENTER, deg, holes)[0] ?? null;
    };
    const mid = north ? 0 : 180;
    const degs = Array.from({length:101}, (_x, i) => mid - 50 + i);
    const label = fn(best) ? best : nearestTo(best, fn) ?? best;
    return {fn, label, show:rayArea(CENTER, degs, part)};
  };
}

/* Heartbreak Kick: one tower in the middle of the arena (BossMod's HeartbreakKick: the arena's
   center, up to 8 soakers), hit 5, then 6, then 7 times. Statics do it one of two ways: the
   party soaks it, or the tanks soak it with invulns while everyone else stays out (the owner;
   Pressure's Settings pick it). With the tanks, any spot out of the tower is correct; for a melee,
   any spot in max melee (the owner, 2026-11-28), which is all out of the tower: the tower is
   inside the boss's hitbox. */
export function kickScene(s: SlotName, way: "party" | "tanks"): Scene {
  const tower = kickTower(CENTER), hit = towerHit(CENTER);
  const outside = (deg: number): Stretch | null => [TOWER_R, toEdge(CENTER, deg)];
  const out: Zone = {fn:p => inArena(p) && dist(p, CENTER) > TOWER_R, label:[50, 72],
    show:rayArea(CENTER, Array.from({length:361}, (_x, d) => d), outside)};
  const inMelee: Zone = {fn:p => dist(p, CENTER) > TOWER_R && dist(p, CENTER) <= MELEE_R, label:[50, 50 + MELEE_R - 2],
    show:rayArea(CENTER, Array.from({length:361}, (_x, d) => d), () => [TOWER_R, MELEE_R])};
  /* With invulns, one tank soaks each set and the other waits out of the tower in max melee (the
     owner, 2026-11-29). The tanks decide their own order; the drill's example is MT, then OT, then MT. */
  const soaker = (i: number): SlotName => i % 2 === 0 ? "MT" : "OT", mine = (i: number): boolean => way === "tanks" && soaker(i) === s;
  const where = (i: number): Zone => way === "party" || mine(i) ? {c:CENTER, r:TOWER_R} : byRole<Zone>(s, {Healer:out, Melee:inMelee, Ranged:out, Tank:inMelee});
  const steps = [5, 6, 7].map((n, i): Step => ({
    q:`Heartbreak Kick: ${n} hits. Where do you stand?`, z:where(i),
    a:way === "party" ? byRole(s, {Healer:["In the tower, with the party.", "Heal between the hits."], Melee:["In the tower, with the party."], Ranged:["In the tower, with the party."], Tank:["In the tower, with the party."]})
      : byRole(s, {Healer:["Anywhere out of the tower.", "The tanks soak it with invulns. Heal them between the hits."],
        Melee:["Anywhere in max melee, out of the tower.", "The tanks soak it with invulns."],
        Ranged:["Anywhere out of the tower.", "The tanks soak it with invulns."],
        Tank:mine(i) ? ["In the tower, with an invuln.", "This set is yours. Your co-tank takes the next."]
          : ["In max melee, out of the tower.", "Your co-tank takes this set with an invuln."]}),
    // With the party, or on your own set, you take the hits on purpose; otherwise they must miss you.
    reveal:[hit], ...(way === "party" || mine(i) ? {hits:[]} : {}),
    // The party soaks it with you, or this set's tank stands in it and the rest wait out of it on
    // their rest spots (the app's choice: no source shows where).
    party:partyBy(s, x => way === "party" ? "you" : x === soaker(i) ? [50, 54] : restSpot(x, BOSS, REACH))}));
  return {setup:["One tower in the middle, hit 5, then 6, then 7 times.",
      ...(way === "party" ? ["Here the party soaks it."] : ["Here the tanks soak it with invulns, one set each.", ...(partyOf(s).role === "Tank" ? ["Here MT takes the 5 and 7 hits, OT the 6. Tanks pick their order."] : [])])],
    boss:BOSS, overlays:[tower], steps, party:{slot:s},
    rule:kickRule(s)};
}

/* Ecliptic Stampede for a marked player: your start spot as the markers come, then your six
   puddles along your wall, one at each Atomic Impact, then your spot by the boss while the
   others soak the towers and take the tethers. The tethers lock on to the players closest to
   the middle of each tower, so the four players by the boss are never tethered (the video). Your puddles stay on the floor (ATOMIC_PUDDLE). The other marked
   player drops theirs along the other wall at the same times.
   As the markers come, two proximity AoEs land in opposite corners, and the two marked players
   take the two safe corners, one on each wall (EclStart decides who goes where). */
export function eclipticScene(s: EclBaiter, {meteors, partner}: EclStart): Scene & {ecl: EclPlan} {
  if (!partner) throw new Error("eclipticScene needs a marked partner");
  const wall = eclWallOf(s, {meteors, partner});
  if (wall === "none") throw new Error("eclipticScene needs a wall");
  const other: EclWall = wall === "north" ? "south" : "north", spots = wallSpots(wall, meteors), otherSpots = wallSpots(other, meteors);
  // You walk from your safe corner along the wall, away from it: west from the east end, east from the west end.
  const west = spots[0][0] > 50;
  const dir = west ? "west" : "east", back = west ? "east" : "west", waymark = west ? "B" : "D";
  // A wall spot reaches 4 units ahead and 2 units back, so a correct click stays clear of the last
  // puddle (15 units back, 12.5 units wide). The two inner spots are open areas (innerPuddle).
  const wallDrop = (p: Point): RectZone => ({rect:west ? [p[0] - 4, p[1] - 5, p[0] + 2, p[1] + 5] : [p[0] - 2, p[1] - 5, p[0] + 4, p[1] + 5]});
  const corners = meteorCorners(meteors), sameSide = isNorth(START_CORNER[s]) === isNorth(START_CORNER[partner]);
  const why = !sameSide ? `${partner} is marked on the other side, so you keep your side.`
    : corners.includes(START_CORNER[s]) ? `${partner} is on your side too. You are closer to the proximity AoE, so you cross.`
    : `${partner} is on your side too. ${partner} is closer to the proximity AoE and crosses.`;
  const answer = (i: number): Lines => {
    if (i === 0) return [`The ${wall} wall, in line with ${waymark}.`, why, `Then walk ${dir} along the wall, one puddle at a time.`];
    if (i < 4) return [`One step ${dir} along the ${wall} wall, clear of the last puddle.`];
    if (i === 4) return ["Step in from the wall, just inside your puddles.", "Clear of the corners and the middle of each tower."];
    return [`Another one just inside your puddles, a step ${back}.`, "Clear of the corners, the tower middles and your puddles."];
  };
  const towers: Overlay[] = [soloTower(ECL_TOWERS[0]), soloTower(ECL_TOWERS[1]), pairTower(ECL_TOWERS[2]), pairTower(ECL_TOWERS[3])];
  // The others: the tanks and melee under the boss, your partner along the other wall, the two in
  // the middle under the boss too. After the sixth puddle they soak the towers (NE and SE are the
  // tank towers here), then the tethered stretch to the corners.
  const plan = eclPlan(s, [s, partner], meteors), soakers = eclSoakers(plan, [0, 1]);
  const dropParty = (i: number): PartySpots => partyBy(s, x => x === partner ? otherSpots[i] : i === 5 ? soakers[x] ?? underBoss(x) : underBoss(x));
  const drops: Step[] = spots.map((p, i): Step => ({ party:dropParty(i),
    q:i === 0 ? `You and ${partner} are marked. Proximity AoEs ${cornerPair(meteors)}. Where do you drop your first puddle?` : `Puddle ${i + 1}?`,
    ...(i < 4 ? {z:wallDrop(p)} : {zf:innerPuddle(wall, p)}), stand:p, drop:ATOMIC_PUDDLE, a:answer(i),
    // The other marked player drops a puddle along the other wall at the same time; the towers
    // appear while the fifth puddle drops.
    // The proximity AoEs show with the first one, as you pick your wall.
    cue:[atomicPuddle(otherSpots[i]), ...(i === 0 ? proximityDots(meteors) : []), ...(i === 4 ? towers : [])],
    // The towers go off just after the sixth puddle (Cosmic Kiss, a second after Atomic Impact 6).
    ...(i === 5 ? {reveal:towerHits(ECL_TOWERS, [0, 1])} : {})
  }));
  return {setup:[...ECL_SETUP_START,
      "Two get markers. Two proximity AoEs land in opposite corners.",
      "Marked? Drop four fire puddles along your wall, then two just inside them.", "Then wait by the boss while the others soak the towers."],
    // The others wait in the rest formation, and go to their corners as you answer: three corners
    // taken would leave only yours.
    boss:BOSS, overlays:[], party:{slot:s}, ecl:plan,
    steps:[
      {q:"Where do you stand?", z:{c:ECL_START[s], r:9}, a:[asLine(ECL_START_AT[s])],
        party:eclStartParty(s, underBoss),
        // The markers come as you get there, on you and on one other player.
        reveal:startMarkers([s, partner]), hits:[]},
      ...drops,
      {q:"Puddles done. The others soak the towers and take the tethers. Where do you wait?", z:ECL_WAIT[wall],
        a:wall === "north" ? ["NW of the boss, close to his middle.", "The south wall's player takes NE.", "No tether goes to you, and the four tether lines miss you."]
          : ["NE of the boss, close to his middle.", "The north wall's player takes NW.", "No tether goes to you, and the four tether lines miss you."],
        // The tether lines go off as you wait: all four must miss you.
        reveal:eclWraths(), party:partyBy(s, x => eclEnd(plan, x))}],
    rule:["Marked? Go to the safe corner on your side, away from the proximity AoE.",
      "Two marked on one side? The one closer to the proximity AoE crosses.",
      "On your wall, line up with B or D, then walk away from your corner.",
      "After four, drop two more just inside them, clear of the corners and tower middles.", "Then wait by the boss: north wall NW, south wall NE."]};
}

/** The arena's four corners, by name. A player with no Ecliptic puddles stretches their tether
    to one of them. */
export type EclCorner = "ne" | "se" | "sw" | "nw";
/** The corners clockwise from A (north). The Ecliptic towers stand on the same intercards, so
    this is also the towers' clockwise order from A. */
export const ECL_CORNERS: readonly EclCorner[] = ["ne", "se", "sw", "nw"];
/** A corner's direction from the boss, in degrees clockwise from north. */
const CORNER_DEG: Record<EclCorner, number> = {ne:45, se:135, sw:225, nw:315};
/** The Ecliptic tower on each intercard (the same spots as ECL_TOWERS, by name). */
export const ECL_TOWER_AT: Record<EclCorner, Point> = {ne:[72, 28], se:[72, 72], sw:[28, 72], nw:[28, 28]};
export type Wall = "north" | "east" | "south" | "west";
/** The Ecliptic tether portals: one just inside the middle of each wall (Hector's Fixed Stampede
    mini-guide, 1:46). Drawn inside the edge, as Orbital Omen's portals are; the app's choice. */
export const ECL_PORTAL: Record<Wall, Point> = {north:[50, 2.6], east:[97.4, 50], south:[50, 97.4], west:[2.6, 50]};
/** Where your tether comes from when you stretch it to each corner: go to the wall opposite your
    portal, then clockwise to the corner (the mini-guide, 2:15). A north portal sends you SW. */
const PORTAL_FOR: Record<EclCorner, Wall> = {sw:"north", nw:"east", ne:"south", se:"west"};
const OPPOSITE: Record<Wall, Wall> = {north:"south", east:"west", south:"north", west:"east"};
/** Where a tether is stretched: a box in the corner, 15 units each way, and the spot the moving
    marker goes to. The app's choice. */
const CORNER_BOX: Record<EclCorner, RectZone> = {ne:{rect:[85, 0, 100, 15]}, se:{rect:[85, 85, 100, 100]}, sw:{rect:[0, 85, 15, 100]}, nw:{rect:[0, 0, 15, 15]}};
export const CORNER_STAND: Record<EclCorner, Point> = {ne:[95, 5], se:[95, 95], sw:[5, 95], nw:[5, 5]};
/** The Majestic Meteowrath line through the player tethered to each corner (all four corners get
    one), from that tether's portal. */
const eclWrathAt = (c: EclCorner): Overlay => eclipticWrath(ECL_PORTAL[PORTAL_FOR[c]], CORNER_STAND[c]);
/** All four Majestic Meteowrath lines, as they go off together. */
const eclWraths = (): Overlay[] => ECL_CORNERS.map(eclWrathAt);
/** The four Ecliptic tether portals, as the arena draws them. */
const eclPortals = (): Overlay[] => (Object.keys(ECL_PORTAL) as Wall[]).map((w): Overlay => {
  const [x, y] = ECL_PORTAL[w];
  return {t:"portal", x, y, vert:w === "north" || w === "south"};
});
/** The Ecliptic towers going off: the towers at `spots`, the ones at the indexes in `solo` solo towers. */
const towerHits = (spots: readonly Point[], solo: readonly number[]): Overlay[] => spots.map((p, i) => eclTowerHit(p, solo.includes(i)));
/** A corner at random, for a Practice try with no puddles. */
export const randomCorner = (): EclCorner => ECL_CORNERS[Math.floor(random() * ECL_CORNERS.length)];
/** Where your Ecliptic Stampede ends: your puddles' wall, or the corner your tether ends in. */
export type EclPlace = EclWall | EclCorner;
const isEclCorner = (p: EclPlace): p is EclCorner => ECL_CORNERS.some(c => c === p);
/** Where every other player stands as the tether lines go off: the start of the fireballs. */
const eclEnds = (plan: EclPlan): Partial<Record<SlotName, Point>> =>
  Object.fromEntries(SLOT_NAMES.filter(x => x !== plan.slot).map(x => [x, eclEnd(plan, x)]));
/** A fireball drill's try: your place ("none" rolls a corner), the proximity AoEs that left your
    puddles where they are, and who did what. */
export function eclFireTry(s: EclBaiter, v: string | null): [EclPlace, EclMeteors, EclPlan] {
  const wall = variantWall(v);
  const place = wall === "none" ? randomCorner() : wall, start = randomStart(s, wall);
  const partner = start.partner ?? shuffle(BAITERS.filter(w => w !== s))[0];
  const marked: [EclBaiter, EclBaiter] = start.partner ? [s, partner] : BAITERS.filter(w => w !== s && w !== partner) as [EclBaiter, EclBaiter];
  return [place, start.meteors, eclPlan(s, marked, start.meteors, isEclCorner(place) ? place : undefined)];
}
/* The fireballs: where each player stands. Four-way (Hector's video, 21:10): the four inner
   players on the edge of his hitbox, on their intercards (the north wall's NW, the south wall's
   NE, M1 SW, M2 SE), and the tethered ones farther out on their corner's intercard. Two-way: two
   Line Stacks, east and west (wtfdig): M1 baits the west one on his hitbox and M2 the east one,
   the north wall's player behind M1 and the south wall's behind M2, and the tethered ones
   farther out on their corner's side. Where in a Line Stack each one stands, so every mark shows,
   is the app's choice. */
function fireballParty(plan: EclPlan, four: boolean): PartySpots {
  return partyBy(plan.slot, x => {
    const c = cornerOf(plan, x);
    if (four) {
      if (c) return POINT_AT(CORNER_DEG[c], 24);
      return x === plan.north ? FOUR_WAY_NEAR.north.c : x === plan.south ? FOUR_WAY_NEAR.south.c : POINT_AT(x === "M1" ? 225 : 135, dist(FOUR_WAY_NEAR.north.c, CENTER));
    }
    if (c) return [50 + (c === "ne" || c === "se" ? 1 : -1) * TWO_WAY_TETHERED[2], c === "ne" || c === "nw" ? 45 : 55];
    if (x === plan.north || x === plan.south) return [50 + (x === plan.south ? 1 : -1) * TWO_WAY_MARKED[2], 50];
    return [50 + (x === "M2" ? 1 : -1) * HITBOX, 46];
  });
}
/** Where the healers and ranged start, out on the intercards to bait the markers (wtfdig). */
export const ECL_START: Record<EclBaiter, Point> = {H1:[25, 74], H2:[75, 74], R1:[25, 25], R2:[75, 25]};

/** The healers and ranged: they stay out to bait the markers, and two of them get one. */
export type EclBaiter = "H1" | "H2" | "R1" | "R2";
const BAITERS: readonly EclBaiter[] = ["H1", "H2", "R1", "R2"];
/** Your slot as a baiter. The Ecliptic drills below are a baiter's; a tank or a melee has its own
    (meleeEclScene), so any other slot here is a bug. */
export function eclBaiter(s: SlotName): EclBaiter {
  const b = BAITERS.find(w => w === s);
  if (!b) throw new Error(`${s} does not bait the Ecliptic markers`);
  return b;
}
/** The corner each of them baits from (wtfdig). */
const START_CORNER: Record<EclBaiter, EclCorner> = {H1:"sw", H2:"se", R1:"nw", R2:"ne"};
const isNorth = (c: EclCorner): boolean => c === "ne" || c === "nw";
const meteorCorners = (m: EclMeteors): readonly EclCorner[] => m === "nw-se" ? ["nw", "se"] : ["ne", "sw"];
/** The two corners as the text says them: "NW and SE". */
const cornerPair = (m: EclMeteors): string => meteorCorners(m).map(c => c.toUpperCase()).join(" and ");
/** Where a proximity AoE lands in its corner. The app's choice: the source gives only the intercard. */
const METEOR_AT: Record<EclCorner, Point> = {ne:[88, 12], se:[88, 88], sw:[12, 88], nw:[12, 12]};
/** The two proximity AoEs, where they land. They show from the step after your start spot to
    the end, so you can read your safe corner at any time. */
const proximityDots = (m: EclMeteors): Overlay[] => meteorCorners(m).map(c => proximityDot(METEOR_AT[c]));
/** A marker on each marked player, where they stand as the markers come. */
const startMarkers = (marked: readonly EclBaiter[]): Overlay[] => marked.map((w): Overlay => ({t:"target", x:ECL_START[w][0], y:ECL_START[w][1]}));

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
export interface EclStart { meteors: EclMeteors; partner: EclBaiter | null }
/** Every way it can start for you, all equally likely. Two of the four healers and ranged are
    marked, so you are marked in half of them, with each of the other three as often. */
export function eclStarts(s: EclBaiter): EclStart[] {
  const others = BAITERS.filter(w => w !== s);
  return ECL_METEORS.flatMap(meteors => [...others.map((): EclStart => ({meteors, partner:null})), ...others.map((partner): EclStart => ({meteors, partner}))]);
}
/** Your puddles' wall in that start, or "none" when you are not marked. */
export function eclWallOf(s: EclBaiter, e: EclStart): EclWall | "none" {
  if (!e.partner) return "none";
  return northOf(s, e.partner, e.meteors) === s ? "north" : "south";
}
/** A start at random that gives you this wall (a Practice try). */
export function randomStart(s: EclBaiter, wall: EclWall | "none"): EclStart {
  const fits = eclStarts(s).filter(e => eclWallOf(s, e) === wall);
  return fits[Math.floor(random() * fits.length)];
}
/** A Practice variant as a wall: "north", "south" or "none". */
const variantWall = (v: string | null): EclWall | "none" => v === "north" || v === "south" ? v : "none";

/** Who does what in Ecliptic Stampede: the marked players on the north and south walls, and the
    player who stretches a tether to each corner (the tanks and the two healers or ranged in the
    middle). `slot` is the player the plan is drawn for. */
export interface EclPlan { slot: SlotName; north: EclBaiter; south: EclBaiter; corners: Record<EclCorner, SlotName> }
/** The plan for a start with these two marked. You stretch to `yours` when you are tethered; the
    other tethers go to the other corners at random (each portal is random). */
function eclPlan(s: SlotName, marked: readonly [EclBaiter, EclBaiter], meteors: EclMeteors, yours?: EclCorner): EclPlan {
  const north = northOf(marked[0], marked[1], meteors), south = marked[0] === north ? marked[1] : marked[0];
  const tethered = shuffle(([["MT", "OT"], BAITERS.filter(w => !marked.includes(w))] as SlotName[][]).flat().filter(x => x !== s));
  const corners: Partial<Record<EclCorner, SlotName>> = {};
  if (yours) corners[yours] = s;
  ECL_CORNERS.filter(c => c !== yours).forEach((c, i) => { corners[c] = tethered[i]; });
  assertEveryKey(ECL_CORNERS, corners);
  return {slot:s, north, south, corners};
}
/** A plan for a fireball drill that only knows your place: the first partner who gives you your
    wall, or for a corner, the other two healers or ranged after the first one marked. */
export function eclPlanFor(s: EclBaiter, place: EclPlace, meteors: EclMeteors): EclPlan {
  const others = BAITERS.filter(w => w !== s);
  if (isEclCorner(place)) return eclPlan(s, [others[1], others[2]], meteors, place);
  const partner = others.find(w => eclWallOf(s, {meteors, partner:w}) === place) ?? others[0];
  return eclPlan(s, [s, partner], meteors);
}
/** The two healers or ranged in the middle: not marked. */
const eclMiddle = (plan: EclPlan): EclBaiter[] => BAITERS.filter(w => w !== plan.north && w !== plan.south);
/** The corner a player stretches their tether to, if they have one. */
const cornerOf = (plan: EclPlan, x: SlotName): EclCorner | undefined => ECL_CORNERS.find(c => plan.corners[c] === x);
/** Under the boss, with the others there. */
const underBoss = (x: SlotName): Point => stackedAt(x, CENTER);
/** Where a melee soaks a two-player tower: on its edge toward the boss, 6 units in from its middle
    (wtfdig: "stand on edge of tower"; the distance is the app's choice). */
const towerEdge = (t: Point): Point => addVec(t, unit([50 - t[0], 50 - t[1]]), 6);
/* Who soaks which Ecliptic tower (decisions, from the mini-guide and wtfdig): MT the first tank
   tower clockwise from A, OT the first counterclockwise; M1 the first two-player tower clockwise,
   M2 the first counterclockwise, each on its edge; the two in the middle dead center, the first in
   H1 > H2 > R1 > R2 clockwise. `tanks` are the tank towers, as indexes of ECL_CORNERS. */
function eclSoakers(plan: EclPlan, tanks: readonly number[]): Partial<Record<SlotName, Point>> {
  const at = (i: number): Point => ECL_TOWER_AT[ECL_CORNERS[i]];
  const cw = [0, 1, 2, 3], ccw = [3, 2, 1, 0], pairs = cw.filter(i => !tanks.includes(i));
  const [first, second] = eclMiddle(plan);
  return {MT:at(cw.find(i => tanks.includes(i)) ?? 0), OT:at(ccw.find(i => tanks.includes(i)) ?? 1),
    M1:towerEdge(at(pairs[0])), M2:towerEdge(at(pairs[1])), [first]:at(pairs[0]), [second]:at(pairs[1])};
}
/* Where each player is when the tether lines go off: the tethered in their corners; the others in a
   square inside the hitbox, one on each intercard (Hector's video, 20:40): the north wall's player
   NW, the south wall's NE, M1 SW and M2 SE. */
function eclEnd(plan: EclPlan, x: SlotName): Point {
  const c = cornerOf(plan, x);
  if (c) return CORNER_STAND[c];
  return x === plan.north ? ECL_WAIT.north.c : x === plan.south ? ECL_WAIT.south.c : POINT_AT(x === "M1" ? 225 : 135, 5);
}

/** The first two lines of every Ecliptic Stampede drill's setup. */
const ECL_SETUP_START: Lines = ["Tanks and melee stack under the boss.", "Healers and ranged stay out to bait the markers."];
/** The pairs of Ecliptic towers that can be the tank towers, as indexes of ECL_CORNERS. */
const TANK_PAIRS = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]] as const;
/** Which two towers are the tank towers, at random. A drill draws it before the marked players,
    so each pattern code keeps its pattern. */
const randomTankTowers = (): readonly number[] => TANK_PAIRS[Math.floor(random() * TANK_PAIRS.length)];
/** Two of the healers and ranged at random: the ones the puddle markers go on. */
const randomMarked = (): [EclBaiter, EclBaiter] => shuffle([...BAITERS]).slice(0, 2) as [EclBaiter, EclBaiter];
const isEclBaiter = (x: SlotName): x is EclBaiter => BAITERS.some(b => b === x);
/** Where everyone stands as Ecliptic Stampede starts: the healers and ranged on their start
    spots, the tanks and melee at `inner`, under the boss. */
const eclStartParty = (s: SlotName, inner: (x: SlotName) => PartySpot): PartySpots => partyBy(s, x => isEclBaiter(x) ? ECL_START[x] : inner(x));
/** The Ecliptic towers, once the tank towers, the marked players and the proximity AoEs are known:
    the plan for the others, who soaks which tower, the towers on the floor and their hits. */
function eclTowerRound(s: SlotName, tanks: readonly number[], marked: readonly [EclBaiter, EclBaiter], meteors: EclMeteors, corner?: EclCorner) {
  const plan = eclPlan(s, marked, meteors, corner), soakers = eclSoakers(plan, tanks);
  return {plan, soakers,
    towers:ECL_CORNERS.map((c, i): Overlay => tanks.includes(i) ? soloTower(ECL_TOWER_AT[c]) : pairTower(ECL_TOWER_AT[c])),
    hitsOf:towerHits(ECL_CORNERS.map(c => ECL_TOWER_AT[c]), tanks),
    isMarked:(x: SlotName): boolean => x === plan.north || x === plan.south,
    /** A marked player's puddle spot i along their wall. */
    onWall:(x: SlotName, i: number): Point => wallSpots(x === plan.north ? "north" : "south", meteors)[i]};
}

/* Ecliptic Stampede for a player with no puddles (Hector's Fixed Stampede mini-guide,
   https://www.youtube.com/watch?v=p8cL88OKEWE, 0:24 to 2:20). Your start spot, then under the
   boss with the tanks and melee while the two marked players drop their puddles. Then you soak
   a two-player tower dead center, so its tether goes to you and not to the melee on its edge, and
   you stretch the tether to the corner opposite your portal, then clockwise.
   - Which two of the four towers are the tank towers, and which other healer or ranged is in the
     middle with you, change from pull to pull (random here). Of the two in the middle, the first
     in H1 > H2 > R1 > R2 takes the first two-player tower clockwise from A, the other the first
     counterclockwise. So H1 always goes clockwise and R2 always counterclockwise.
   - `corner` is where your tether ends, which sets your portal (PORTAL_FOR), and `meteors` where
     the proximity AoEs land, which sets where the marked players drop their puddles. */
export function eclipticFreeScene(s: EclBaiter, corner: EclCorner, meteors: EclMeteors): Scene & {ecl: EclPlan} {
  const tanks = randomTankTowers();
  const others = BAITERS.filter(w => w !== s);
  const mate = others[Math.floor(random() * others.length)];
  const [m1, m2] = others.filter(w => w !== mate), marked = [m1, m2] as const;
  // The two-player towers, clockwise from A: you take the first, or the second when you go counterclockwise.
  const pairSpots = ECL_CORNERS.filter((_c, i) => !tanks.includes(i));
  const cw = BAITERS.indexOf(s) < BAITERS.indexOf(mate), mine = pairSpots[cw ? 0 : 1], tower = ECL_TOWER_AT[mine];
  const wall = PORTAL_FOR[corner], portal = ECL_PORTAL[wall], stand = CORNER_STAND[corner];
  // The plan for the others: the marked players' walls (northOf), and the other tethers' corners.
  const {plan, soakers, towers, hitsOf, isMarked, onWall} = eclTowerRound(s, tanks, marked, meteors, corner);
  const why = s === "H1" ? "H1 always takes the first two-player tower clockwise from A."
    : s === "R2" ? "R2 always takes the first two-player tower counterclockwise from A."
    : cw ? `${mate} is in the middle with you. You come first, so you go clockwise.`
    : `${mate} is in the middle too: ${mate} comes first and goes clockwise, so you go counterclockwise.`;
  return {setup:[...ECL_SETUP_START,
      "Not marked? Join them under the boss, then soak a two-player tower dead center.", "Its tether goes to you: stretch it to a corner."],
    boss:BOSS, overlays:[], party:{slot:s}, ecl:plan,
    // Your tether shows from the tether step (index 3) and follows you. No stretch distance is
    // known for it (BossMod only baits the line), so it never shows as stretched.
    tether:{portal, you:{t:"mark", x:tower[0], y:tower[1], l:s, r:markRole(partyOf(s).role)}, from:3, fixed:true},
    steps:[
      {q:"Where do you stand?", z:{c:ECL_START[s], r:9}, a:[asLine(ECL_START_AT[s])],
        party:eclStartParty(s, underBoss),
        // The markers come as you get there, on two of the others.
        reveal:startMarkers(marked), hits:[]},
      {q:`${marked[0]} and ${marked[1]} are marked. You are not. Where do you go?`, z:{c:CENTER, r:HITBOX}, cue:proximityDots(meteors),
        // The marked players go to their walls; everyone else stacks under the boss with you.
        party:partyBy(s, x => isMarked(x) ? onWall(x, 0) : "you"),
        a:["Under the boss, with the tanks and melee.", "The marked players drop their puddles along the north and south walls."]},
      {q:"Towers. Which one do you soak?", z:{c:tower, r:ECL_SOAK_R}, stand:tower, cue:[...allPuddles(meteors), ...towers],
        party:partyBy(s, x => isMarked(x) ? onWall(x, 5) : soakers[x] ?? underBoss(x)),
        a:[`The ${mine.toUpperCase()} two-player tower, dead center.`, why, "A melee stands on its edge, by the boss."],
        // The towers go off: you soak your own, and the other three must miss you.
        reveal:hitsOf, hits:hitsOf.filter((_h, i) => ECL_CORNERS[i] !== mine)},
      {q:`A tether from the ${wall} portal. Where do you stretch it?`, z:CORNER_BOX[corner], stand, cue:eclPortals(),
        a:[`The ${corner.toUpperCase()} corner.`, `Opposite your portal is the ${OPPOSITE[wall]} wall. Then clockwise, to the corner.`],
        // All four lines go off. Yours goes through you; the other three must miss you.
        reveal:eclWraths(), hits:ECL_CORNERS.filter(c => c !== corner).map(eclWrathAt), party:partyBy(s, x => eclEnd(plan, x))}],
    rule:["Not marked? Stack under the boss.", "Two-player tower: dead center. H1 > H2 > R1 > R2, first clockwise from A.",
      "Tether: go to the wall opposite your portal, then clockwise to the corner."]};
}

/** The first line of an Ecliptic fireball drill's setup: your puddles' wall, or your tether's corner. */
const eclFireSetup = (p: EclPlace): string => isEclCorner(p) ? `You took a tether. You stretched it to the ${p.toUpperCase()} corner.`
  : `You were marked. You dropped your puddles along the ${p.toUpperCase()} wall.`;

/** How far out from the boss you stand in a Two-way Fireball Line Stack, in units: [nearest,
    farthest, best]. The melee bait each Line Stack on his hitbox (12.5). Behind them, a marked
    player stands just outside it and a tethered player farther out (the owner, November 25, from
    Hector's Fixed Stampede mini-guide at 2:44: about 11.5, 16 and 20; the raidplan says "Baits ON
    the hitbox, non-baits OUTSIDE the hitbox"). So nobody but the melee baits the line. */
const TWO_WAY_MARKED = [13.5, 20, 16] as const, TWO_WAY_TETHERED = [18, 34, 20] as const;
/** Your Two-way Fireball spot: the east or west Line Stack, `at` units out from the boss. */
function twoWaySpot(east: boolean, [lo, hi, best]: readonly [number, number, number]): Zone {
  const sx = east ? 1 : -1, rect: RectZone["rect"] = [Math.min(50 + sx * lo, 50 + sx * hi), 43, Math.max(50 + sx * lo, 50 + sx * hi), 57];
  return {fn:p => inZone(p, {rect}), label:[50 + sx * best, 50], show:[{rect}]};
}

/** Ecliptic Stampede's Two-way Fireball: two Line Stacks, east and west. The south wall's player,
    and a tether in an east corner, join the east one (the mini-guide, 2:40). */
export function eclTwoWayScene(p: EclPlace, meteors: EclMeteors, plan: EclPlan): Scene {
  const east = p === "south" || p === "ne" || p === "se", tethered = isEclCorner(p), side = east ? "east" : "west";
  return {setup:[eclFireSetup(p), "The boss casts Two-way Fireball: two Line Stacks, east and west."], ordered:true,
    boss:BOSS, overlays:allPuddles(meteors), party:{slot:plan.slot, start:eclEnds(plan)},
    steps:[{q:"Which Line Stack do you join? Click it.", party:fireballParty(plan, false), z:twoWaySpot(east, tethered ? TWO_WAY_TETHERED : TWO_WAY_MARKED),
      a:tethered ? [`The ${side} Line Stack, behind the players by the boss.`, "The melee bait it under the boss, so stay farther out."]
        : [`The ${side} Line Stack, in max melee.`, "The melee bait it under the boss, in front of you."],
      // You join one Line Stack; the other must miss you.
      reveal:[twoWayFireball([50, 50], [0, 50]), twoWayFireball([50, 50], [100, 50])], hits:[twoWayFireball([50, 50], east ? [0, 50] : [100, 50])]}],
    rule:TWO_WAY_RULE};
}

/** Your Four-way Fireball spot by the boss: the circle, less the parts inside the two Line Stacks
    beside yours. Those two run square to your own line, through the boss, so a spot is out of them
    when it is at least half a line's width out along your own line. */
function fourWayNear(deg: number, {c, r}: CircleZone): Zone {
  const out = (p: Point): number => (p[0] - 50) * Math.sin(deg * DEG) - (p[1] - 50) * Math.cos(deg * DEG);
  const part = (d: number): Stretch | null => {
    const x = crossCircle(CENTER, d, c, r);
    if(!x) return null;
    const lo = Math.max(x[0], FOUR_WAY_HALF / Math.cos((d - deg) * DEG));
    return x[1] - lo > 0.3 ? [lo, x[1]] : null;
  };
  return {fn:p => dist(p, c) <= r && out(p) >= FOUR_WAY_HALF, label:c,
    show:rayArea(CENTER, Array.from({length:81}, (_x, i) => deg - 40 + i), part)};
}

/** A tethered player's Four-way Fireball spot, out on the intercard: the circle, with the fire
    puddles on the floor cut out. */
function fourWayOut(deg: number, {c, r}: CircleZone, meteors: EclMeteors): Zone {
  const holes = [...wallSpots("north", meteors), ...wallSpots("south", meteors)].map(q => ({q, r:ATOMIC_PUDDLE.r}));
  const part = (d: number): Stretch | null => {
    const x = crossCircle(CENTER, d, c, r);
    return x ? cutOut([x], CENTER, d, holes)[0] ?? null : null;
  };
  return {fn:p => dist(p, c) <= r && holes.every(h => dist(p, h.q) > h.r), label:c,
    show:rayArea(CENTER, Array.from({length:41}, (_x, i) => deg - 20 + i), part)};
}

/** Ecliptic Stampede's Four-way Fireball: Pair Stacks on the four closest players. A marked player
    takes NW (north wall) or NE (south wall), under the boss. A tethered player stays on their
    corner's intercard, further out, behind the player by the boss (the mini-guide, 2:25). The
    spot 24 units out is the app's choice. */
export function eclFourWayScene(p: EclPlace, meteors: EclMeteors, plan: EclPlan): Scene {
  const deg = isEclCorner(p) ? CORNER_DEG[p] : p === "south" ? 45 : 315;
  const z: Zone = isEclCorner(p) ? fourWayOut(deg, {c:POINT_AT(deg, 24), r:7}, meteors) : fourWayNear(deg, FOUR_WAY_NEAR[p]);
  return {setup:[eclFireSetup(p), "The boss casts Four-way Fireball: Pair Stacks on the four closest players."], ordered:true,
    boss:BOSS, overlays:allPuddles(meteors), party:{slot:plan.slot, start:eclEnds(plan)},
    steps:[{q:"Which Pair Stack do you take?", z, party:fireballParty(plan, true),
      a: isEclCorner(p) ? [`${p.toUpperCase()}, on your corner's intercardinal, behind the player by the boss.`] : p === "south" ? ["NE, under the boss."] : ["NW, under the boss."],
      // Four line stacks from the boss through the four closest pairs: NW, NE, SW and SE.
      reveal:[315, 45, 225, 135].map(a => fourWayFireball([50, 50], POINT_AT(a, 10))),
      // You take yours; the other three must miss you.
      hits:[315, 45, 225, 135].filter(a => a !== deg).map(a => fourWayFireball([50, 50], POINT_AT(a, 10)))}],
    rule:FOUR_WAY_RULE};
}

/* Ecliptic Stampede for a melee (wtfdig; decisions): you stack under the boss with the tanks while
   two healers or ranged get the puddle markers. Then you soak a two-player tower on its edge by
   the boss (M1 the first clockwise from A, M2 the first counterclockwise), and wait inside his
   hitbox, M1 SW and M2 SE (Hector's video, 20:40), while the others take the tethers. A melee
   never gets puddles or a tether. Which towers are the tank towers, who is marked and where the
   proximity AoEs land are random. */
/** A melee's spot in a two-player tower: near its edge spot, but out of the dead-center spot of
    the healer or ranged (ECL_SOAK_R from the middle), so the tether goes to them. */
function meleeTowerZone(tower: Point, edge: Point): Zone {
  const hole = [{q:tower, r:ECL_SOAK_R}];
  const part = (deg: number): Stretch | null => cutOut([[0, ECL_SOAK_R]], edge, deg, hole).find(f => f[0] < 0.01) ?? null;
  return {fn:p => dist(p, edge) <= ECL_SOAK_R && dist(p, tower) > ECL_SOAK_R, label:edge, show:rayArea(edge, Array.from({length:361}, (_x, d) => d), part)};
}
export function meleeEclScene(s: SlotName, meteors: EclMeteors = ECL_METEORS[Math.floor(random() * ECL_METEORS.length)]): Scene & {ecl: EclPlan} {
  const tanks = randomTankTowers(), marked = randomMarked();
  const {plan, soakers, towers, hitsOf, isMarked, onWall} = eclTowerRound(s, tanks, marked, meteors);
  const cw = partyOf(s).lp === 1, pairSpots = ECL_CORNERS.filter((_c, i) => !tanks.includes(i)), mine = pairSpots[cw ? 0 : 1];
  const edge = towerEdge(ECL_TOWER_AT[mine]), wait = POINT_AT(cw ? 225 : 135, 5);
  return {setup:[...ECL_SETUP_START,
      "Then soak a two-player tower, on its edge by the boss.", "The others take the tethers: wait under the boss."],
    boss:BOSS, overlays:[], party:{slot:s, start:Object.fromEntries(BAITERS.map(w => [w, ECL_START[w]]))}, ecl:plan,
    steps:[
      {q:"Ecliptic Stampede starts. Where do you stand?", z:{c:CENTER, r:HITBOX},
        a:[asLine(ECL_START_AT[s]), "Melee never get the puddle markers."],
        party:eclStartParty(s, () => "you"),
        // The markers come as you get there, on two of the healers and ranged.
        reveal:startMarkers(marked), hits:[]},
      {q:`${marked[0]} and ${marked[1]} are marked. Where do you stay while they drop their puddles?`, z:{c:CENTER, r:HITBOX}, cue:proximityDots(meteors),
        a:["Under the boss, with the tanks.", "The marked players drop their puddles along the north and south walls."],
        party:partyBy(s, x => isMarked(x) ? onWall(x, 0) : "you")},
      {q:"Towers. Which one do you soak?", z:meleeTowerZone(ECL_TOWER_AT[mine], edge), stand:edge, cue:[...allPuddles(meteors), ...towers],
        party:partyBy(s, x => isMarked(x) ? onWall(x, 5) : soakers[x] ?? underBoss(x)),
        a:[`The ${mine.toUpperCase()} two-player tower, on its edge by the boss.`,
          `${s} takes the first two-player tower ${spotOf(ECL_TOWER_WAY, s)} from A.`,
          "A healer or ranged stands dead center, so the tether goes to them."],
        // The towers go off: you soak your own, and the other three must miss you.
        reveal:hitsOf, hits:hitsOf.filter((_h, i) => ECL_CORNERS[i] !== mine)},
      {q:"The others take the tethers. Where do you wait?", z:{c:wait, r:3.5}, cue:eclPortals(),
        a:[`${spotOf(ECL_MELEE_WAIT, s)}, under the boss.`, "No tether goes to you, and the four tether lines miss you."],
        party:partyBy(s, x => eclEnd(plan, x)), reveal:eclWraths(), hits:eclWraths()}],
    rule:["Melee: stack under the boss with the tanks.", "Two-player tower: on its edge by the boss. M1 clockwise from A, M2 counterclockwise.",
      "Then wait under the boss: M1 SW, M2 SE."]};
}

/** The fireballs for a melee: the start is random, as a melee has no wall or corner of its own. */
function meleeFireTry(s: SlotName): [EclMeteors, EclPlan] {
  const meteors = ECL_METEORS[Math.floor(random() * ECL_METEORS.length)];
  return [meteors, eclPlan(s, randomMarked(), meteors)];
}
/** How far out from the boss a melee baits a Two-way Fireball Line Stack: on his hitbox (12.5),
    in front of the marked player (13.5 and out). The inner end is the app's choice. */
const TWO_WAY_MELEE = [8, 13.5, HITBOX] as const;
/** Two-way Fireball for a melee: bait the west (M1) or east (M2) Line Stack on the hitbox (wtfdig).
    The full fight passes the proximity AoEs and the plan of its Ecliptic Stampede. */
export function meleeTwoWayScene(s: SlotName, [meteors, plan]: [EclMeteors, EclPlan] = meleeFireTry(s)): Scene {
  const west = partyOf(s).lp === 1;
  return {setup:["You waited by the boss.", "The boss casts Two-way Fireball: two Line Stacks, east and west."], ordered:true,
    boss:BOSS, overlays:allPuddles(meteors), party:{slot:s, start:eclEnds(plan)},
    steps:[{q:"Which Line Stack do you bait? Click it.", party:fireballParty(plan, false), z:twoWaySpot(!west, TWO_WAY_MELEE),
      a:[`The ${spotOf(TWO_WAY_MELEE_SIDE, s)} Line Stack, under the boss.`, "You bait it: the others stand behind you."],
      reveal:[twoWayFireball([50, 50], [0, 50]), twoWayFireball([50, 50], [100, 50])], hits:[twoWayFireball([50, 50], west ? [100, 50] : [0, 50])]}],
    rule:TWO_WAY_RULE};
}
/** Four-way Fireball for a melee: bait SW (M1) or SE (M2) on the edge of his hitbox (wtfdig). */
export function meleeFourWayScene(s: SlotName, [meteors, plan]: [EclMeteors, EclPlan] = meleeFireTry(s)): Scene {
  const deg = byLp(s, 225, 135);
  return {setup:["You waited by the boss.", "The boss casts Four-way Fireball: Pair Stacks on the four closest players."], ordered:true,
    boss:BOSS, overlays:allPuddles(meteors), party:{slot:s, start:eclEnds(plan)},
    steps:[{q:"Which Pair Stack do you take?", party:fireballParty(plan, true),
      z:fourWayNear(deg, {c:POINT_AT(deg, dist(FOUR_WAY_NEAR.north.c, CENTER)), r:FOUR_WAY_NEAR.north.r}),
      a:[`${spotOf(ECL_MELEE_WAIT, s)}, under the boss.`],
      reveal:[315, 45, 225, 135].map(a => fourWayFireball([50, 50], POINT_AT(a, 10))),
      hits:[315, 45, 225, 135].filter(a => a !== deg).map(a => fourWayFireball([50, 50], POINT_AT(a, 10)))}],
    rule:FOUR_WAY_RULE};
}

/* Ecliptic Stampede for a tank (wtfdig; decisions): under the boss with the melee while two
   healers or ranged get the puddle markers, then the first tank tower clockwise from A (MT) or
   counterclockwise (OT), then a tether: the wall opposite your portal, then clockwise to the
   corner. Which towers are the tank towers, who is marked, the proximity AoEs and your portal are
   random. */
export function tankEclScene(s: SlotName, corner: EclCorner, meteors: EclMeteors): Scene & {ecl: EclPlan} {
  const tanks = randomTankTowers(), marked = randomMarked();
  const {plan, soakers, towers, hitsOf, isMarked, onWall} = eclTowerRound(s, tanks, marked, meteors, corner);
  const cw = s === "MT", tankSpots = ECL_CORNERS.filter((_c, i) => tanks.includes(i)), mine = tankSpots[cw ? 0 : 1], tower = ECL_TOWER_AT[mine];
  const wall = PORTAL_FOR[corner], portal = ECL_PORTAL[wall], stand = CORNER_STAND[corner];
  return {setup:[...ECL_SETUP_START,
      "Then soak your tank tower alone.", "Its tether goes to you: stretch it to a corner."],
    boss:BOSS, overlays:[], party:{slot:s, start:Object.fromEntries(BAITERS.map(w => [w, ECL_START[w]]))}, ecl:plan,
    // Your tether shows from the tether step (index 3) and follows you, as for a healer or ranged.
    tether:{portal, you:{t:"mark", x:tower[0], y:tower[1], l:s, r:"T"}, from:3, fixed:true},
    steps:[
      {q:"Ecliptic Stampede starts. Where do you stand?", z:{c:CENTER, r:HITBOX},
        a:[asLine(ECL_START_AT[s]), "Tanks never get the puddle markers."],
        party:eclStartParty(s, () => "you"),
        reveal:startMarkers(marked), hits:[]},
      {q:`${marked[0]} and ${marked[1]} are marked. Where do you stay while they drop their puddles?`, z:{c:CENTER, r:HITBOX}, cue:proximityDots(meteors),
        a:["Under the boss, with the melee.", "The marked players drop their puddles along the north and south walls."],
        party:partyBy(s, x => isMarked(x) ? onWall(x, 0) : "you")},
      {q:"Towers. Which one do you soak?", z:tankTowerZone(tower, meteors), stand:tower, cue:[...allPuddles(meteors), ...towers],
        party:partyBy(s, x => isMarked(x) ? onWall(x, 5) : soakers[x] ?? underBoss(x)),
        a:[`The ${mine.toUpperCase()} tank tower, alone: anywhere in it.`, `${s} takes the first tank tower ${spotOf(ECL_TOWER_WAY, s)} from A.`],
        reveal:hitsOf, hits:hitsOf.filter((_h, i) => ECL_CORNERS[i] !== mine)},
      {q:`A tether from the ${wall} portal. Where do you stretch it?`, z:CORNER_BOX[corner], stand, cue:eclPortals(),
        a:[`The ${corner.toUpperCase()} corner.`, `Opposite your portal is the ${OPPOSITE[wall]} wall. Then clockwise, to the corner.`],
        reveal:eclWraths(), hits:ECL_CORNERS.filter(c => c !== corner).map(eclWrathAt), party:partyBy(s, x => eclEnd(plan, x))}],
    rule:["Tanks: stack under the boss.", "Tank tower: MT the first clockwise from A, OT the first counterclockwise.",
      "Tether: go to the wall opposite your portal, then clockwise to the corner."]};
}
/** A tank's spot in its tank tower: anywhere in it (the owner, 2026-11-29), but out of the fire
    puddles on the floor, which can reach into it. */
function tankTowerZone(tower: Point, meteors: EclMeteors): Zone {
  const R = TANK_TOWER_R, holes = [...wallSpots("north", meteors), ...wallSpots("south", meteors)].map(q => ({q, r:ATOMIC_PUDDLE.r}));
  const part = (deg: number): Stretch | null => cutOut([[0, R]], tower, deg, holes).find(f => f[0] < 0.01) ?? null;
  return {fn:p => dist(p, tower) <= R && holes.every(h => dist(p, h.q) > h.r), label:tower, show:rayArea(tower, Array.from({length:361}, (_x, d) => d), part)};
}
/** The fireballs for a tank: your tether's corner and the rest of the start at random. */
export function tankFireTry(s: SlotName): [EclPlace, EclMeteors, EclPlan] {
  const corner = randomCorner(), meteors = ECL_METEORS[Math.floor(random() * ECL_METEORS.length)];
  return [corner, meteors, eclPlan(s, randomMarked(), meteors, corner)];
}
