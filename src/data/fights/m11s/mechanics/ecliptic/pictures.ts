// The Learn pictures of Ecliptic Stampede and Heartbreak Kick.
import { addVec, angOf, CENTER, polar, unit, zoneCenter } from "../../../../../lib/geometry";
import { isTank, markRole, otherLightParty, partyOf, SLOT_NAMES, slotName } from "../../../../../lib/party";
import {
  at,
  circle,
  guide,
  hit,
  mark,
  rect,
  ring,
  say,
  sceneParty,
  show,
  tag,
  target,
  type Who,
  you,
  youAt,
  youIn,
} from "../../../../../lib/picture";
import { withSeed } from "../../../../../lib/random";
import { assertEveryKey, byLp, byRole } from "../../../../../lib/slots";
import type { Overlay, Picture, Point, SlotName, Zone } from "../../../../../types";
import {
  fourWayFireball,
  kickTower,
  pairTower,
  proximityDot,
  soloTower,
  TANK_TOWER_R,
  TOWER_R,
  towerHit,
  twoWayFireball,
} from "../../attacks";
import { drillById } from "../../drills";
import { FAKE, fakeCircle, fromDrill, PARTY_SIZES, RAIDWIDE, stackHit } from "../../pictures/helpers";
import { BOSS } from "../shared";
import { otherHealer } from "../void";
import { CORNER_STAND, ECL_PORTAL, ECL_START, ECL_TOWER_AT, wallSpots } from "./plan";
import { eclPortals } from "./scenes";

/** An Ecliptic Stampede tether: no source gives its stretch distance, so it never shows as stretched. */
const eclTether = (portal: Point, p: Point): Overlay => ({
  t: "tether",
  x: portal[0],
  y: portal[1],
  x2: p[0],
  y2: p[1],
  fixed: true,
});

/* ---------- Ecliptic Stampede: the pictures of the healers and ranged, and the melee's ---------- */
/** The other two who bait the markers: the ranged for a healer, the healers for a ranged. */
const otherBaiters = (s: SlotName): readonly ("H1" | "H2" | "R1" | "R2")[] => (partyOf(s).role === "Healer" ? ["R1", "R2"] : ["H1", "H2"]);

function eclStartPic(s: SlotName): Picture {
  const base = fromDrill("m-ecl-start", s);
  // The other two baiters stand in their corners, so the question is which of your two corners is yours.
  const others = otherBaiters(s).map((r) => mark(ECL_START[r][0], ECL_START[r][1], r, markRole(partyOf(r).role)));
  const d = { ...base, overlays: [...base.overlays, ...others], after: base.after?.slice(base.hits.length), hits: [] },
    d2 = fromDrill("m-ecl-start", otherLightParty(s)),
    marked = (z: Zone): Overlay => target(zoneCenter(z));
  const under = ring(
    [
      ["MT", "T"],
      ["OT", "T"],
      ["M1", "D"],
      ["M2", "D"],
    ],
    9,
    45,
    90,
  );
  // The last answer: with the other two, in their corners.
  const [a, b] = otherBaiters(s).map((r) => ECL_START[r]),
    wrong: Point = [38, a[1] < 50 ? 22 : 78];
  return {
    ...d,
    options: [
      hit(youIn(s, d.zone), [marked(d.zone)]),
      hit(youIn(s, d2.zone), [marked(d2.zone)]),
      show([stackHit([...under, you(s, [50, 59])]), ...under, you(s, [50, 59])], [circle(CENTER, 12)]),
      hit(youAt(s, wrong), [target(wrong), target(a), target(b)]),
    ],
  };
}

function eclPrioPic(s: SlotName): Picture {
  const NE: Point = [72, 28],
    SE: Point = [72, 72],
    SW: Point = [28, 72],
    NW: Point = [28, 28];
  const ring = (c: Point): Zone => ({ c, r: TOWER_R }),
    cw = ring(SW),
    ccw = ring(NW),
    edge = (c: Point): Point => at(angOf([CENTER[0] - c[0], CENTER[1] - c[1]]), TOWER_R * 0.65, c);
  // The example: the other two baiters have puddles, so light party 1 goes clockwise (SW), light party 2 counterclockwise (NW).
  const lp1 = partyOf(s).lp === 1,
    mine = lp1 ? SW : NW,
    partner = lp1 ? NW : SW,
    mate = otherLightParty(s),
    other: Who = [mate, markRole(partyOf(mate).role)];
  const marked = otherBaiters(s).join(" AND ");
  const everyone = [
    mark(...NE, "MT", "T"),
    mark(...SE, "OT", "T"),
    mark(...edge(SW), "M1", "D"),
    mark(...edge(NW), "M2", "D"),
    mark(...partner, ...other),
    you(s, mine),
  ];
  return {
    overlays: [soloTower(NE), soloTower(SE), pairTower(SW), pairTower(NW), say(marked + " HAVE PUDDLES", 94)],
    boss: BOSS,
    after: everyone,
    answer: [lp1 ? cw : ccw],
    note: "Example: " + otherBaiters(s).join(" and ") + " have puddles. T towers are tank towers; dots are two-player towers.",
    options: [youIn(s, cw, SW), youIn(s, ccw, NW), youIn(s, ring(NE), NE), show([you(s, [50, 94 - 8]), say("YOU STAY OUT", 8)])],
  };
}

function eclCenterPic(s: SlotName): Picture {
  const lp1 = partyOf(s).lp === 1,
    c: Point = lp1 ? [28, 70] : [28, 30],
    turn = (d: number): number => (lp1 ? 180 - d : d);
  const edgeWho = lp1 ? "M1" : "M2",
    m1 = at(turn(135), TOWER_R, c),
    inside = at(turn(225), TOWER_R * 0.8, c),
    tether = (p: Point): Overlay => eclTether(ECL_PORTAL.north, p);
  return {
    overlays: [...eclPortals(), pairTower(c), mark(...m1, edgeWho, "D")],
    boss: BOSS,
    after: [tether(c), you(s, c)],
    answer: [circle(c, 3.5)],
    options: [
      hit(youAt(s, c, 3.5), [tether(c)]),
      hit(youAt(s, inside, 3.5), [tether(inside)]),
      hit(youAt(s, at(turn(225), TOWER_R * 1.45, c), 3.5), [tether(m1)]),
      hit(youAt(s, at(turn(225), TOWER_R, c), 3.5), [tether(m1)]),
    ],
  };
}

function eclTetherPic(s: SlotName): Picture {
  const tank = isTank(s),
    tower = ECL_TOWER_AT[tank ? byLp(s, "ne", "se") : byLp(s, "sw", "nw")],
    portal = ECL_PORTAL.north,
    wall: Point = [tower[0], CORNER_STAND.sw[1]];
  const sw = rect(0, 85, 15, 100),
    se = rect(85, 85, 100, 100),
    walk = (to: Point): Overlay[] => [guide(tower, wall), guide(wall, to), you(s, to)];
  return {
    overlays: [...eclPortals(), tank ? soloTower(tower) : pairTower(tower)],
    boss: BOSS,
    before: [eclTether(portal, tower), you(s, tower)],
    after: walk(CORNER_STAND.sw),
    answer: [sw],
    note: "Example: your tether comes from the north portal. South wall, then clockwise to SW.",
    options: [
      show(walk(CORNER_STAND.sw), [sw]),
      youAt(s, tower, 6),
      show([guide(tower, CENTER), you(s, [50, 60])], [circle(CENTER, 10)]),
      show(walk(CORNER_STAND.se), [se]),
    ],
  };
}

/* Ecliptic Stampede: two marked on one side. The proximity AoEs land in two opposite corners, here
   NW and SE; the one closer to an AoE moves to the other wall. The dots' spots are the app's choice. */
/** For the healers and melee: both healers marked on the south side. H2 goes up to the north
    wall, in line with B. */
function healerAdjustPic(): Picture {
  const up = (x: number): Overlay => guide([x, 74], [x, 6]);
  return {
    overlays: [
      mark(25, 25, "R1", "D"),
      mark(75, 25, "R2", "D"),
      target([25, 74]),
      target([75, 74]),
      mark(25, 74, "H1", "H"),
      mark(75, 74, "H2", "H"),
      proximityDot([12, 12]),
      tag(18, 5, "PROXIMITY"),
      proximityDot([88, 88]),
      tag(82, 95, "PROXIMITY"),
    ],
    boss: BOSS,
    after: [up(75)],
    answer: [circle([75, 74], 7)],
    note: "Example: proximity AoEs NW and SE. H2 is closer to one, so H2 moves north.",
    options: [
      show([up(75)], [circle([75, 74], 7)]),
      show([up(25)], [circle([25, 74], 7)]),
      show([say("NOBODY MOVES", 8)]),
      show([up(25), up(75)], [circle([25, 74], 7), circle([75, 74], 7)]),
    ],
  };
}

/** For the ranged: both ranged marked on the north side. R1 goes down to the south wall, in line with D. */
function rangedAdjustPic(): Picture {
  const down = (x: number): Overlay => guide([x, 26], [x, 94]);
  return {
    overlays: [
      mark(25, 74, "H1", "H"),
      mark(75, 74, "H2", "H"),
      target([25, 25]),
      target([75, 25]),
      mark(25, 25, "R1", "D"),
      mark(75, 25, "R2", "D"),
      proximityDot([12, 12]),
      tag(18, 5, "PROXIMITY"),
      proximityDot([88, 88]),
      tag(82, 95, "PROXIMITY"),
    ],
    boss: BOSS,
    after: [down(25)],
    answer: [circle([25, 25], 7)],
    note: "Example: proximity AoEs NW and SE. R1 is closer to one, so R1 moves south.",
    options: [
      show([down(25)], [circle([25, 25], 7)]),
      show([down(75)], [circle([75, 25], 7)]),
      show([say("NOBODY MOVES", 94)]),
      show([down(25), down(75)], [circle([25, 25], 7), circle([75, 25], 7)]),
    ],
  };
}

/** Ecliptic Stampede starts: a melee goes under the boss with the tanks. */
function meleeEclStartPic(s: SlotName): Picture {
  const d = withSeed("k-ecl-start", () => fromDrill("m-ecl-towers", s));
  // The markers that come next stay off: an answer shows only where you stand.
  // Your mark stands a little south of his middle, so it does not cover the boss.
  const me: Point = [50, 59];
  return { ...d, after: [you(s, me)], options: [youIn(s, d.zone, me), youAt(s, [25, 74], 9), youAt(s, [75, 74], 9), youAt(s, [38, 22])] };
}

/** The example's towers for a melee: M1 on the edge of the SW tower (clockwise from A), M2 of the NW one. */
function meleeEclPrioPic(s: SlotName): Picture {
  const NE: Point = [72, 28],
    SE: Point = [72, 72],
    SW: Point = [28, 72],
    NW: Point = [28, 28];
  const edge = (c: Point): Point => at(angOf([CENTER[0] - c[0], CENTER[1] - c[1]]), TOWER_R * 0.65, c),
    lp1 = partyOf(s).lp === 1;
  const mine = edge(lp1 ? SW : NW),
    other: Point = edge(lp1 ? NW : SW);
  const everyone = [
    mark(...NE, "MT", "T"),
    mark(...SE, "OT", "T"),
    mark(...SW, "H1", "H"),
    mark(...NW, "H2", "H"),
    mark(...other, otherLightParty(s), "D"),
    you(s, mine),
  ];
  return {
    overlays: [soloTower(NE), soloTower(SE), pairTower(SW), pairTower(NW), say("R1 AND R2 HAVE PUDDLES", 94)],
    boss: BOSS,
    after: everyone,
    answer: [circle(mine, 3.5)],
    note: "Example: R1 and R2 have puddles. T towers are tank towers; dots are two-player towers.",
    options: [
      youAt(s, edge(SW), 3.5),
      youAt(s, edge(NW), 3.5),
      youAt(s, NE, TOWER_R),
      show([you(s, [50, 59]), say("YOU STAY UNDER THE BOSS", 8)]),
    ],
  };
}

/** The example's towers for a tank: tank towers NE and SE. MT takes NE (the first clockwise from A),
    OT takes SE (the first counterclockwise). */
function tankEclPrioPic(s: SlotName): Picture {
  const NE: Point = [72, 28],
    SE: Point = [72, 72],
    SW: Point = [28, 72],
    NW: Point = [28, 28];
  const edge = (c: Point): Point => at(angOf([CENTER[0] - c[0], CENTER[1] - c[1]]), TOWER_R * 0.65, c),
    mt = s === "MT";
  const mine = mt ? NE : SE,
    other = mt ? SE : NE;
  const everyone = [
    mark(...SW, "H1", "H"),
    mark(...NW, "H2", "H"),
    mark(...edge(SW), "M1", "D"),
    mark(...edge(NW), "M2", "D"),
    mark(...other, mt ? "OT" : "MT", "T"),
    you(s, mine),
  ];
  return {
    overlays: [soloTower(NE), soloTower(SE), pairTower(SW), pairTower(NW), say("R1 AND R2 HAVE PUDDLES", 94)],
    boss: BOSS,
    after: everyone,
    answer: [circle(mine, TANK_TOWER_R)],
    note: "Example: tank towers NE and SE. T towers are tank towers; dots are two-player towers.",
    options: [
      youAt(s, NE, TANK_TOWER_R),
      youAt(s, SE, TANK_TOWER_R),
      youAt(s, edge(SW), 3.5),
      show([you(s, [50, 59]), say("YOU STAY UNDER THE BOSS", 8)]),
    ],
  };
}

/** Where in a tank tower a tank stands: dead center, alone. */
function tankEclCenterPic(s: SlotName): Picture {
  const c: Point = s === "MT" ? [72, 28] : [72, 72],
    tether = (q: Point): Overlay => eclTether(ECL_PORTAL.north, q);
  return {
    overlays: [...eclPortals(), soloTower(c), pairTower([28, 72]), mark(...at(angOf([22, -22]), 6, [28, 72]), "M1", "D")],
    boss: BOSS,
    after: [tether(c), you(s, c)],
    answer: [circle(c, TANK_TOWER_R)],
    options: [
      hit(youAt(s, c, TANK_TOWER_R), [tether(c)]),
      youAt(s, at(angOf([c[0] - 50, c[1] - 50]), TOWER_R * 1.45, c), 3.5),
      youAt(s, [24, 76], 3.5),
      youAt(s, [50, 59], 6),
    ],
  };
}

/** Where in the tower a melee stands: on its edge by the boss, while its healer takes the tether dead center. */
function meleeEclCenterPic(s: SlotName): Picture {
  const lp1 = partyOf(s).lp === 1,
    c: Point = lp1 ? [28, 70] : [28, 30],
    turn = (d: number): number => (lp1 ? 180 - d : d);
  // On the edge by the boss, 6 units in from the middle, as the drill has it (towerEdge).
  const edge = addVec(c, unit([CENTER[0] - c[0], CENTER[1] - c[1]]), 6),
    tether = (q: Point): Overlay => eclTether(ECL_PORTAL.north, q),
    healer = slotName({ lp: partyOf(s).lp, role: "Healer" });
  return {
    overlays: [...eclPortals(), pairTower(c)],
    boss: BOSS,
    after: [tether(c), mark(...c, healer, "H"), you(s, edge)],
    answer: [circle(edge, 3.5)],
    options: [
      show([tether(c), mark(...c, healer, "H"), you(s, edge)], [circle(edge, 3.5)]),
      hit(youAt(s, c, 3.5), [tether(c)]),
      youAt(s, at(turn(225), TOWER_R * 1.45, c), 3.5),
      youAt(s, at(turn(225), TOWER_R, c), 3.5),
    ],
  };
}

/** Where a melee waits while the others take the tethers: by the boss, M1 SW and M2 SE. */
function meleeEclTetherPic(s: SlotName): Picture {
  // The wait spots are under the boss: the marks stand on them and cover part of his dot.
  const d = withSeed("k-ecl-tether", () => fromDrill("m-ecl-towers", s, null, 3)),
    lp1 = partyOf(s).lp === 1,
    me = at(lp1 ? 225 : 135, 5),
    otherWait = at(lp1 ? 135 : 225, 5);
  return {
    ...d,
    after: [...(d.after ?? []).filter((o) => !(o.t === "mark" && o.label === s)), you(s, me)],
    options: [youIn(s, d.zone, me), youAt(s, otherWait, 3.5), youAt(s, CORNER_STAND.sw, 6), youAt(s, [50, 94], 6)],
  };
}

/** The other players of a fireball card, from the same seeded build as its picture: the card's
    seed, not the fixed one fromDrill gives its own party, so they stand where your pattern puts them. */
function fireballParty(seed: string, id: string, s: SlotName, v: string): Partial<Record<SlotName, Point>> {
  return withSeed(seed, () => sceneParty(drillById(id).build(s, v), 0, PARTY_SIZES));
}

/* The Ecliptic example of k-ecl-prio, k-ecl-center and k-ecl-tether: proximity AoEs NW and SE,
   R1 and R2 marked. R1 starts NW, where an AoE lands, so R1 crosses to the south wall and R2 takes
   the north wall (wtfdig). Tank towers NE and SE, two-player towers SW and NW. At the towers: MT
   NE, OT SE, H1 and M1 SW, H2 and M2 NW, each melee on the edge (decisions); R1 and R2 by their
   last puddles. At the tethers: the tethered in the corners (yours SW, from the north portal; the
   others' portals are the example's), the others in a square inside the hitbox (Hector's video). */
function eclExample(s: SlotName, when: "towers" | "tethers"): Partial<Record<SlotName, Point>> {
  if (partyOf(s).role === "Ranged") return rangedEclExample(s, when);
  const edge = (t: Point): Point => at(angOf([CENTER[0] - t[0], CENTER[1] - t[1]]), 6, t);
  const towers: Record<SlotName, Point> = {
    MT: ECL_TOWER_AT.ne,
    OT: ECL_TOWER_AT.se,
    H1: ECL_TOWER_AT.sw,
    M1: edge(ECL_TOWER_AT.sw),
    H2: ECL_TOWER_AT.nw,
    M2: edge(ECL_TOWER_AT.nw),
    R2: wallSpots("north", "nw-se")[5],
    R1: wallSpots("south", "nw-se")[5],
  };
  // A healer tethers SW and the other healer NW; with you a melee, H1 SW and H2 NW.
  // A healer tethers SW and the other healer NW; with you a melee, H1 SW and H2 NW; with you a tank,
  // you take SW and H1 the corner your tank tower's tether would have had.
  const role = partyOf(s).role;
  const healers =
    role === "Healer"
      ? { [s]: CORNER_STAND.sw, [otherHealer(s)]: CORNER_STAND.nw }
      : role === "Tank"
        ? { [s]: CORNER_STAND.sw, H1: s === "MT" ? CORNER_STAND.ne : CORNER_STAND.se, H2: CORNER_STAND.nw }
        : { H1: CORNER_STAND.sw, H2: CORNER_STAND.nw };
  const tethers: Partial<Record<SlotName, Point>> = {
    ...healers,
    MT: CORNER_STAND.ne,
    OT: CORNER_STAND.se,
    R2: at(315, 5),
    R1: at(45, 5),
    M1: at(225, 5),
    M2: at(135, 5),
  };
  assertEveryKey(SLOT_NAMES, tethers);
  const spots = when === "towers" ? towers : tethers;
  return Object.fromEntries(SLOT_NAMES.filter((x) => x !== s).map((x) => [x, spots[x]]));
}

/* The ranged's Ecliptic example: the same, with H1 and H2 marked. H2 starts SE, where an AoE lands,
   so H2 crosses to the north wall and H1 takes the south wall (wtfdig). R1 soaks the SW tower with
   M1 (R1 first of the two in the middle, so clockwise from A), R2 the NW one with M2. At the
   tethers: you SW, from the north portal, and the other ranged NW. */
function rangedEclExample(s: SlotName, when: "towers" | "tethers"): Partial<Record<SlotName, Point>> {
  const edge = (t: Point): Point => at(angOf([CENTER[0] - t[0], CENTER[1] - t[1]]), 6, t);
  const towers: Record<SlotName, Point> = {
    MT: ECL_TOWER_AT.ne,
    OT: ECL_TOWER_AT.se,
    R1: ECL_TOWER_AT.sw,
    M1: edge(ECL_TOWER_AT.sw),
    R2: ECL_TOWER_AT.nw,
    M2: edge(ECL_TOWER_AT.nw),
    H2: wallSpots("north", "nw-se")[5],
    H1: wallSpots("south", "nw-se")[5],
  };
  const tethers: Partial<Record<SlotName, Point>> = {
    [s]: CORNER_STAND.sw,
    [otherLightParty(s)]: CORNER_STAND.nw,
    MT: CORNER_STAND.ne,
    OT: CORNER_STAND.se,
    H2: at(315, 5),
    H1: at(45, 5),
    M1: at(225, 5),
    M2: at(135, 5),
  };
  assertEveryKey(SLOT_NAMES, tethers);
  const spots = when === "towers" ? towers : tethers;
  return Object.fromEntries(SLOT_NAMES.filter((x) => x !== s).map((x) => [x, spots[x]]));
}

/** These Learn pictures, by card id. */
export const ECLIPTIC_PICTURES: Partial<Record<string, (s: SlotName) => Picture>> = {
  // The markers go on the players outside, so each answer draws a marker on you where you stand.
  // The drill's first step reveals the markers that come next, and it draws your
  // co-healer at their spot; this card leaves them out, as an answer puts you there.
  "k-ecl-start": (s) =>
    byRole(s, {
      Healer: () => eclStartPic(s),
      Ranged: () => eclStartPic(s),
      Melee: () => meleeEclStartPic(s),
      Tank: () => meleeEclStartPic(s),
    })(),
  // Each role learns the pair of its own kind: the ranged both ranged, the others both healers.
  "k-ecl-adjust": (s) => (partyOf(s).role === "Ranged" ? rangedAdjustPic() : healerAdjustPic()),
  // Hector's Fixed Stampede example: tank towers NE and SE, two-player towers NW and SW, and R1 and
  // R2 marked for the puddles. The tower spots are the app's example; they change from pull to pull.
  // Clockwise from A, the first two-player tower is SW (with M1, and H1 first in H1 > H2 > R1 > R2);
  // counterclockwise, it is NW (with M2 and H2). In each, the melee stands on the edge nearest the
  // boss and the healer dead center.
  "k-ecl-prio": (s) =>
    byRole(s, {
      Healer: () => eclPrioPic(s),
      Ranged: () => eclPrioPic(s),
      Melee: () => meleeEclPrioPic(s),
      Tank: () => tankEclPrioPic(s),
    })(),
  // The tether goes to the player in the middle of the tower, so it draws from its portal (here
  // the north one) to whoever the answer puts there. M1 stands on the tower's edge. The answers put
  // you in the middle, just inside the edge, outside the tower, and on the edge.
  // The shared Ecliptic example: H1 soaks the SW tower with M1 (both clockwise from A), H2 the NW
  // one with M2 (both counterclockwise). The angles are NW's, turned for SW.
  "k-ecl-center": (s) =>
    byRole(s, {
      Healer: () => eclCenterPic(s),
      Ranged: () => eclCenterPic(s),
      Melee: () => meleeEclCenterPic(s),
      Tank: () => tankEclCenterPic(s),
    })(),
  // The drill's no-puddle pattern: a portal in the middle of each wall, your tower on an
  // intercard. Your tether comes from the north portal, so you go to the south wall, then
  // clockwise into the SW corner. Going by your tower (NW) would send you to SE instead.
  "k-ecl-tether": (s) =>
    byRole(s, {
      Healer: () => eclTetherPic(s),
      Ranged: () => eclTetherPic(s),
      Melee: () => meleeEclTetherPic(s),
      Tank: () => eclTetherPic(s),
    })(),
  // Two-way Fireball is two line stacks from the boss, east and west. Four-way is four line stacks
  // of two players each, NW, NE, SW and SE. Both are 6 yalms wide (BossMod).
  // A fireball drill rolls where the proximity AoEs left the puddles; the seed keeps each picture the same.
  "k-ecl-two": (s) => {
    const d = withSeed("k-ecl-two", () => fromDrill("m-ecl-two", s, "north"));
    // The east Line Stack, mirrored from your spot in the west one.
    // A tethered tank's best spot is by waymark B or D, so its mark stands farther out in its Line Stack.
    const c = zoneCenter(d.zone),
      me: Point = isTank(s) ? [c[0] > 50 ? 82 : 18, 50] : c,
      mirror: Point = [100 - me[0], me[1]];
    return {
      ...d,
      after: [...d.hits, you(s, me)],
      options: [
        show([twoWayFireball(CENTER, [0, 50]), you(s, me)], [d.zone]),
        show([twoWayFireball(CENTER, [100, 50]), you(s, mirror)], [circle(mirror, 5)]),
        hit(youAt(s, [43, 43], 5.5), [twoWayFireball(CENTER, [43, 43])]),
        show([fakeCircle(CENTER, FAKE.smallCircle), you(s, [50, 58])], [circle(CENTER, 9)]),
      ],
    };
  },
  "k-ecl-four": (s) => {
    const d = withSeed("k-ecl-four", () => fromDrill("m-ecl-four", s, "south"));
    return {
      ...d,
      options: [
        hit(youIn(s, d.zone), [fourWayFireball(CENTER, zoneCenter(d.zone))]),
        hit(youAt(s, [43, 43], 5.5), [fourWayFireball(CENTER, [43, 43])]),
        show([fourWayFireball(CENTER, [100, 50]), you(s, [68, 50])], [rect(60, 43, 84, 57)]),
        // A tethered tank's own Pair Stack can run to the SW corner, so its last answer is the middle.
        isTank(s)
          ? hit(
              youAt(s, [50, 58], 5),
              [315, 45, 225, 135].map((a) => fourWayFireball(CENTER, polar(a, 10))),
            )
          : hit(youAt(s, [6, 94], 6), [fourWayFireball(CENTER, [6, 94])]),
      ],
    };
  },
  /* The tower is under the boss, in the middle of the arena (BossMod). The tanks stand in it, south
     of his center. In this example the tanks soak it, so your green area is out of the tower,
     the drill's "tanks" way. */
  "k-hb": (s) => {
    const tank = isTank(s),
      all = [mark(46, 58.5, "MT", "T"), mark(54, 58.5, "OT", "T")],
      tower = CENTER,
      out = fromDrill("m-hb", s, "tanks").zone;
    // As a tank you are one of the two in the tower: your mark shows only with the answer.
    const tanks = tank ? [...all.filter((o) => !(o.t === "mark" && o.label === s)), you(s, s === "MT" ? [46, 58.5] : [54, 58.5])] : all,
      before = tank ? all.filter((o) => !(o.t === "mark" && o.label === s)) : all;
    return {
      overlays: [kickTower(tower)],
      boss: BOSS,
      before,
      after: [towerHit(tower), ...tanks, say("5, THEN 6, THEN 7 HITS", 8)],
      answer: [out],
      note: tank
        ? "Example: the tanks soak it with invulns. Or the party soaks it."
        : "Example: the tanks soak it with invulns, and you stay out. Or the party soaks it.",
      options: [
        show([towerHit(tower), ...tanks, say("5, THEN 6, THEN 7 HITS", 8)], [out]),
        tank
          ? show([towerHit(tower), ...before, you(s, [50, 92]), say("YOU STAY OUT", 8)], [circle([50, 92], 6)])
          : show([towerHit(tower), you(s, [50, 58.5]), say("YOU SOAK IT ALONE", 8)], [circle(tower, TOWER_R)]),
        show([...tanks, say("RAISE THE PARTY", 8)]),
        show([RAIDWIDE, ...tanks, say("IT IS THE ENRAGE", 8)]),
      ],
    };
  },
};

/** Where the other players stand on these answer pictures, for the pictures that do not get it
    from their drill step (fromDrill). */
export const ECLIPTIC_PARTY: Partial<Record<string, (s: SlotName) => Partial<Record<SlotName, Point>>>> = {
  "k-ecl-adjust": (s) =>
    fromDrill(byRole(s, { Healer: "m-ecl-start", Ranged: "m-ecl-start", Melee: "m-ecl-towers", Tank: "m-ecl-towers" }), s).party ?? {},
  "k-ecl-prio": (s) => eclExample(s, "towers"),
  "k-ecl-center": (s) => eclExample(s, "towers"),
  "k-ecl-tether": (s) => eclExample(s, "tethers"),
  // The same seeded build as the picture, so the others stand where your pattern puts them.
  "k-ecl-two": (s) => fireballParty("k-ecl-two", "m-ecl-two", s, "north"),
  "k-ecl-four": (s) => fireballParty("k-ecl-four", "m-ecl-four", s, "south"),
};
