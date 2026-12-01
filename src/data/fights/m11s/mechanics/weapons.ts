// The boss's weapons: the jump sets of Assault Evolved and Ultimate Trophy Weapons, the tornadoes and
// their gusts, and the weapon he holds for Raw Steel Trophy.

import { addVec, angOf, dist, inArena, leftOf, polar, unit } from "../../../../geometry";
import { packAround, stackedAt } from "../../../../lib/partyRoute";
import { random, shuffle } from "../../../../lib/random";
import { byLp, byRole, bySlot } from "../../../../lib/slots";
import { partyOf } from "../../../../party";
import type { Boss, Lines, Overlay, PartySpot, PartySpots, Point, Scene, SlotName, Step, Zone } from "../../../../types";
import { axeHit, axeStack, gust, RAW_STACK_HALF, rawSteelBuster, rawSteelImpact, SCYTHE_CLEAR_DEG, SCYTHE_SAFE, SPREAD_R, SWORD_HALF, safeRing, scytheDonut, scytheProteans, sharedCone, swordCross, swordLine, swordPocket, TORNADO_R, tankCone } from "../attacks";
import { FIRST_WEAPON_RULE, RAW_STEEL_RULE, SCYTHE_RULE } from "../rules";
import { crossCircle, cutOut, far, rayArea, type Stretch } from "./areas";
import { BOSS, byTank, otherTank, POINT_AT, partyBy, SLOT_NAMES } from "./shared";

export type JumpWeaponType = "axe" | "sword" | "scythe";
/** One weapon in a jump set. `a` is its direction from the arena center, in degrees clockwise from north.
    `axis`, when set, turns the icon: it is the long side, from the handle end to the tip. */
export interface JumpWeapon { a: number; p: Point; type: JumpWeaponType; where?: string; tornado?: boolean; axis?: Point }
/** Everything a jump-set drill needs: the weapons, where the boss stands after each jump, the steps and the drawing. */
export interface JumpSet { W: JumpWeapon[]; states: Boss[]; steps: Step[]; overlays: Overlay[]; slot: SlotName }

const WEAPON_TYPES: JumpWeaponType[] = ["axe", "sword", "scythe"];
const ORDINALS = ["First", "Second", "Third", "Fourth", "Fifth", "Sixth"];
// TS note: `as const` makes the array read-only and keeps each entry as its exact text type.
/** A weapon spot's direction as the text says it: a cardinal as a word, an intercardinal short. */
export const WHERE = ["north", "NE", "east", "SE", "south", "SW", "west", "NW"] as const;
/** A weapon spot: 29 units (11.6 yalms) from the arena center, `a` degrees clockwise from north.
    No source gives the distance: it is the app's choice, close to the spots in Hector's diagram. */
export const atAngle = (a: number): Point => polar(a, 29);

/** How far a weapon's name sits from its spot, out to the side of the line it rests along. The
    app's choice: clear of the weapon's icon and line. */
const TAG_OUT = 11;

/** Where the name of a weapon at p, resting along u, goes: out to the side of its line, on the
    side away from the arena center, so it stays clear of the waymark and the boss. */
function weaponTagAt(p: Point, u: Point): Point {
  const n: Point = [-u[1], u[0]];
  const side = n[0] * (p[0] - 50) + n[1] * (p[1] - 50) >= 0 ? 1 : -1;
  return addVec(p, n, side * TAG_OUT);
}

/* A jump set: the boss starts in the middle and jumps to each weapon in order.
   He faces the way he jumped, so relative north at each weapon = his travel direction. */
export function buildJumpSet(s: SlotName, W: JumpWeapon[]): JumpSet {
  const states: Boss[] = [{x:50, y:50, f:W[0].a}];
  const dirs: Point[] = [];   // dirs[i] = the direction of the jump into weapon i
  let prev: Point = [50, 50];
  W.forEach(w => {
    const d = unit([w.p[0] - prev[0], w.p[1] - prev[1]]);
    dirs.push(d);
    states.push({x:w.p[0], y:w.p[1], f:angOf(d), d});
    prev = w.p;
  });
  /* The scythe lies with its butt on his left and its blade end on his right as he lands,
     so H1 (butt) and H2 (point) can read their spot from the weapon itself.
     A weapon with an axis is drawn turned that way instead, and the scythe spots follow it. */
  const scytheAxis = (w: JumpWeapon, i: number): Point => w.axis ?? [-dirs[i][1], dirs[i][0]];
  const overlays: Overlay[] = [];
  W.forEach((w, i) => {
    // The line the weapon rests along. Without a turn, a sword or an axe lies across the line to
    // the arena center (as Weapon draws it).
    const out = unit([w.p[0] - 50, w.p[1] - 50]);
    const u: Point = w.type === "scythe" ? scytheAxis(w, i) : w.axis ?? [-out[1], out[0]];
    const at = weaponTagAt(w.p, u);
    const tag: Overlay = {t:"tag", spawn:i, x:at[0], y:at[1], s:w.type.toUpperCase()};
    if(w.type === "scythe"){
      const d: Point = [u[1], -u[0]];
      overlays.push({t:"scythe", spawn:i, x:w.p[0], y:w.p[1], ux:u[0], uy:u[1], dx:d[0], dy:d[1]}, tag);
    } else {
      const turn = w.axis ? {ux:w.axis[0], uy:w.axis[1]} : {};
      overlays.push(tag, {t:w.type, spawn:i, x:w.p[0], y:w.p[1], ...turn});
    }
  });
  // Light party 1 takes the sword pocket on his left, light party 2 the one on his right (wtfdig).
  const HW = SWORD_HALF, side = byLp(s, 1, -1), own = side === 1 ? "left" : "right";
  // The tornadoes the weapons before this one left on the floor. Walking into one sends you
  // flying, so no later correct area takes in its voidzone (BossMod's Maelstrom).
  const tornadoes: Point[] = [];
  const steps = W.map((w, i): Step => {
    const st = states[i + 1], P: Point = [st.x, st.y], d = dirs[i], L = leftOf(d), sv: Point = [L[0] * side, L[1] * side];
    const where = w.where || WHERE[Math.round(w.a / 45) % 8];
    let z: Zone, a: Lines, reveal: Overlay[], stand: Point | undefined, hits: Overlay[] | undefined;
    if(w.type === "axe"){
      const middle = addVec(P, unit([50 - P[0], 50 - P[1]]), 28);
      z = {c:middle, r:7};
      a = ["Axe, " + where + ": Party Stack in the middle.", "Stay outside the axe AoE."];
      // The axe's hit around him, and the Party Stack the party takes in the middle.
      reveal = [axeHit(P), axeStack(middle)];
      hits = [axeHit(P)];
    } else if(w.type === "scythe"){
      // Your clock spot around him, close in: H1 at the butt end, H2 at the point end, as the
      // scythe is drawn; M1 behind him on the butt side, M2 on the point side; R1 in front of him on the
      // butt side, R2 on the point side (wtfdig).
      z = scytheSpot(P, polar(angOf(scytheAxis(w, i)) - 90 + CLOCK[s], SCYTHE_CLOCK_R, P));
      a = ["Scythe, " + where + ": close in " + bySlot(s, {H1:"at the butt (the handle end).", H2:"at the point (the blade end).",
        M1:"relative SW: between the butt and directly behind the boss.", M2:"relative SE: between the point and directly behind the boss.",
        R1:"relative NW, between the butt and his front.", R2:"relative NE, between the point and his front.",
        MT:"directly in front of the boss (relative north).", OT:"directly behind the boss (relative south)."})];
      // Proteans: a cone on every player, so each player takes a clock spot close around him.
      // The point and the butt (H2 and H1) are two of the eight spots, opposite each other.
      const pointAt = angOf(scytheAxis(w, i));
      // And a donut: only close to him is out of it, so the clock spots are close in. Its inner
      // edge shows as a green ring. Each player still takes their own protean cone there.
      const cones = scytheProteans(P, pointAt);
      reveal = [scytheDonut(P), safeRing(P, SCYTHE_SAFE), ...cones];
      // Your own cone is the one on your clock spot: cone 0 is at the point (H2's spot, 90 on the
      // clock), and they go clockwise, so the butt (H1) is cone 4.
      const mine = ((CLOCK[s] - 90 + 360) % 360) / 45;
      hits = [scytheDonut(P), ...cones.filter((_c, k) => k !== mine)];
    } else {
      // Safe pocket: behind him (f < -HW) and on your side (sd > HW), outside both arms of the
      // cross. Anywhere in it inside the arena is correct, except in a tornado already on the
      // floor, and the drawn pocket is the same area.
      const inPocket = (p: Point): boolean => { const v: Point = [p[0] - P[0], p[1] - P[1]], f = v[0] * d[0] + v[1] * d[1], sd = v[0] * sv[0] + v[1] * sv[1]; return inArena(p) && f < -HW && sd > HW; };
      const floor = [...tornadoes];   // a copy: the list grows after this weapon
      const fn = (p: Point): boolean => inPocket(p) && floor.every(t => dist(p, t) >= TORNADO_R);
      // A tornado in the pocket sits well inside it, far from both arms and the wall, so the
      // drawing cuts it out as a hole. A pocket holds one at most.
      const inside = floor.filter(inPocket);
      if(inside.length > 1) throw new Error("a sword pocket holds more than one tornado");
      const hole = inside.map(t => Array.from({length:48}, (_x, k) => polar(k * 7.5, TORNADO_R, t)))[0];
      const poly = swordPocket(P, d, sv);
      // Where to stand: on the pocket's diagonal, 2 yalms (5 units) clear of each arm, so in the
      // moment you can see that you are safe. That is about 25 units (9.9 yalms) from him. The
      // sword's stack is a line from him through you, so the melee can stand closer in that line.
      const CLEAR = 5;
      stand = addVec(addVec(P, d, -(HW + CLEAR)), sv, HW + CLEAR);
      z = {fn, show:[hole ? {poly, hole} : {poly}], label:addVec(P, unit(addVec([-d[0], -d[1]], sv)), (HW + CLEAR) * Math.SQRT2 + 4)};
      a = ["Sword, " + where + ": the pocket behind him, on his " + own + ".", "It is on the side he jumped from.", "Stand a few steps in from its inner corner.",
        bySlot(s, {H1:"Light party 1 stacks on you.", H2:"Light party 2 stacks on you.", M1:"Stack with H1: light party 1 stacks on H1.", M2:"Stack with H2: light party 2 stacks on H2.",
          R1:"Stack with H1: light party 1 stacks on H1.", R2:"Stack with H2: light party 2 stacks on H2.",
          MT:"Stack with H1: light party 1 stacks on H1.", OT:"Stack with H2: light party 2 stacks on H2."}),
        // The Light Party Stack is a line from him through the healer, so a melee can stand closer
        // on it, in max melee, and keep hitting him.
        ...byRole(s, {Healer:[], Melee:["You can stand closer to him on that line, in max melee."], Ranged:[], Tank:[]})];
      // The cross, and a Light Party line stack from him through each healer: yours, and the
      // other healer's in the pocket on his other side.
      const other = addVec(addVec(P, d, -(HW + CLEAR)), sv, -(HW + CLEAR));
      reveal = [...swordCross(P, d), swordLine(P, stand), swordLine(P, other)];
      hits = [...swordCross(P, d), swordLine(P, other)];
    }
    // The tornado shows where the Tornadoes drill has it (the owner's choice), so it does not
    // move when the fight reaches the baits.
    const tornado = w.tornado ? tornadoNear(P) : null;
    const leave: Overlay | null = tornado ? {t:"tornado", x:tornado[0], y:tornado[1]} : null;
    if(tornado) tornadoes.push(tornado);
    // The other light party's sword pocket, on his other side, out of the cross and the tornadoes.
    const otherPocket = (p: Point): boolean => { const v: Point = [p[0] - P[0], p[1] - P[1]];
      return inArena(p) && v[0] * d[0] + v[1] * d[1] < -HW && -(v[0] * sv[0] + v[1] * sv[1]) > HW && tornadoes.every(t => dist(p, t) >= TORNADO_R); };
    const party = weaponParty(s, w.type, P, angOf(scytheAxis(w, i)) - 90, addVec(addVec(P, d, -(HW + 5)), sv, -(HW + 5)), otherPocket);
    return {q:ORDINALS[i] + " weapon: click where you go.", z, a, reveal, leave, stand, party, ...(hits ? {hits} : {})};
  });
  return {W, states, steps, overlays, slot:s};
}

/** How far from the boss the party takes its clock spots for the scythe: the healers' spot, 9.5
    units out (the app's choice). */
const SCYTHE_CLOCK_R = 9.5;
/* Where the other players go for a weapon at P (wtfdig): the axe's Party Stack is with you; the
   sword's Light Party stacks are with you for your light party, and for the other one on the
   other healer in the pocket on his other side (`pocket`), the others around them; the scythe's
   proteans put each player on their clock spot (CLOCK) around him, from his front (`front`,
   degrees clockwise from north). */
function weaponParty(s: SlotName, type: JumpWeaponType, P: Point, front: number, pocket: Point, inPocket: (p: Point) => boolean): PartySpots {
  const mine = partyOf(s).lp;
  // The other light party stacks on its healer, inside their pocket.
  const theirs = type === "sword" ? packAround(SLOT_NAMES.filter(x => partyOf(x).lp !== mine && partyOf(x).role !== "Healer"), pocket, inPocket) : new Map<SlotName, Point>();
  return Object.fromEntries(SLOT_NAMES.filter(x => x !== s).map((x): [SlotName, PartySpot] => [x,
    type === "axe" ? "you" : type === "sword" ? (partyOf(x).lp === mine ? "you" : theirs.get(x) ?? pocket)
      : polar(front + CLOCK[x], SCYTHE_CLOCK_R, P)]));
}

/** How far from the scythe spot a click still counts, before the safe ground cuts it down: the
    app's choice. */
const SCYTHE_REACH = 5;

/* The scythe's correct area: within SCYTHE_REACH of your spot (its best spot), but only where
   nothing else hits you. The donut leaves only SCYTHE_SAFE around him, and the next player's
   protean cone starts SCYTHE_CLEAR_DEG off your clock spot. The map draws the same area. */
function scytheSpot(P: Point, spot: Point): Zone {
  const mine = angOf([spot[0] - P[0], spot[1] - P[1]]);
  /** How many degrees the direction from him to p is off your clock spot. */
  const off = (p: Point): number => Math.abs(((angOf([p[0] - P[0], p[1] - P[1]]) - mine + 540) % 360) - 180);
  const fn = (p: Point): boolean => dist(p, spot) <= SCYTHE_REACH && dist(p, P) <= SCYTHE_SAFE && off(p) < SCYTHE_CLEAR_DEG;
  // Each ray from him: the stretch of it that is near the spot and inside the safe ring.
  const part = (deg: number): Stretch | null => {
    const x = crossCircle(P, deg, spot, SCYTHE_REACH);
    if(!x) return null;
    const f: Stretch = [Math.max(0, x[0]), Math.min(x[1], SCYTHE_SAFE)];
    return f[1] - f[0] > 0.3 ? f : null;
  };
  const edge = Math.ceil(SCYTHE_CLEAR_DEG) - 1;
  const degs = Array.from({length:2 * edge + 1}, (_x, k) => mine - edge + k);
  return {fn, label:spot, show:rayArea(P, degs, part)};
}

/* Assault Evolved: three weapons. The boss faces the first, then goes clockwise. The weapons face
   his jumps, as in the second set (cactbot reads both sets' order from their facing), but here
   the tell is the boss's facing.
   `order` forces the weapon types in the order he takes them (the fight pattern picks); without it,
   the order is random. */
export function buildAssault(s: SlotName, order?: JumpWeaponType[]): JumpSet {
  return buildJumpSet(s, faceApproach(assaultWeapons(order)));
}

/** Three weapons in a triangle, in the order he takes them: the first, then clockwise. Two are
    90 degrees apart and the third is across from the gap between them, so the gaps are 90, 135 and
    135 (Hector's "triangle format", the owner's choice). No two are ever straight across, so he
    never jumps across the middle: a weapon reached that way would face the middle, as square as
    the first one, and cactbot's "R11S Trophy Weapons" trigger finds the first weapon that way. */
function assaultWeapons(order?: JumpWeaponType[]): JumpWeapon[] {
  const base = 45 * Math.floor(random() * 8);
  const spots = [base, base + 90, base + 225].map((a) => a % 360);
  const a0 = spots[Math.floor(random() * 3)];
  const angles = [a0].concat(spots.filter((a) => a !== a0).sort((x, y) => ((x - a0 + 360) % 360) - ((y - a0 + 360) % 360)));
  // A forced order replaces the shuffle's result, but the shuffle still runs, so the random
  // calls stay the same and a fight code still rebuilds every other part the same way.
  const shuffled = shuffle([...WEAPON_TYPES]), types = order ?? shuffled;
  return angles.map((a, i): JumpWeapon => ({a, p:atAngle(a), type:types[i]}));
}

/** Each weapon faces where the boss jumps to it from: its long side lies square across that
    jump, with its flat side toward him. The first faces the middle, and each other one faces the
    weapon before it. He always lands on the flat side, so the scythe's butt is on his left. */
export function faceApproach(W: JumpWeapon[]): JumpWeapon[] {
  let prev: Point = [50, 50];
  return W.map((w): JumpWeapon => {
    const t = unit([w.p[0] - prev[0], w.p[1] - prev[1]]);
    prev = w.p;
    return {...w, axis:[-t[1], t[0]]};
  });
}

/* Assault Evolved, second set (1:33, after Void Stardust). The boss does not face a weapon until
   his cast starts, but the weapons show the order (cactbot reads it from their facing): the one
   that faces the middle, square to the boss, goes first. Then clockwise. */
export function buildAssault2(s: SlotName, order?: JumpWeaponType[]): JumpSet {
  const W = faceApproach(assaultWeapons(order));
  // The weapons used to get a random turn and flip. Those random numbers are still drawn, so a
  // fight code made before this change builds the rest of the fight the same way.
  for(let i = 0; i < W.length; i++){ if(i){ random(); random(); } random(); }
  const set = buildJumpSet(s, W);
  set.states[0].f = null;
  return set;
}

/* Ultimate Trophy Weapons: six weapons, resolved in spawn order.
   The first spawns south, slightly west (then clockwise) or slightly east (then counterclockwise).
   The second spawns northwest or northeast. The rest sit on cardinals.
   The first three are all different, and so are the last three. The last four leave tornadoes. */
export function buildUltimate(s: SlotName, forceCw?: boolean): JumpSet & {cw: boolean} {
  // The coin is always tossed, so a forced direction leaves the other random calls in place.
  const toss = random() < 0.5, cw = forceCw ?? toss;
  const angles = cw ? [200, 315, 90, 180, 270, 0] : [160, 45, 270, 180, 90, 0];
  const names = cw ? ["south, slightly west", "NW", "east", "south", "west", "north"]
                   : ["south, slightly east", "NE", "west", "south", "east", "north"];
  const types = shuffle([...WEAPON_TYPES]).concat(shuffle([...WEAPON_TYPES]));
  const set = buildJumpSet(s, angles.map((a, i): JumpWeapon => ({a, p:atAngle(a), type:types[i], where:names[i], tornado:i >= 2})));
  set.states[0].f = null;   // no facing arrow, so the spawn order is the only clue
  return {...set, cw};
}

/** A picked weapon order ("sword-axe-scythe") as weapon types, or undefined for Random.
    The picks were checked against the known orders when they were saved. */
export const orderFrom = (pick?: string): JumpWeaponType[] | undefined => pick ? pick.split("-") as JumpWeaponType[] : undefined;

/* The scenes around a jump set. Practice and the full fight both use them, so a
   fight can pass in a set built with the player's choices. */
export function assaultScene(A: JumpSet, s: SlotName): Scene {
  return {
    setup:["Three weapons are on the floor. The boss is in the middle.",
      "The red arrow points at the weapon he faces. He jumps to it first.",
      "Then he goes clockwise.",
      "Sword: watch where he jumps from.",
      "Scythe: the butt is the end with the upright handle. The point is the blade tip."],
    overlays:A.overlays,
    bossAt:n => A.states[Math.min(n, A.states.length - 1)],
    steps:A.steps, party:{slot:s},
    rule:[...FIRST_WEAPON_RULE,
      "Sword: the pocket on the side he jumped from, " + byLp(s, "on his left", "on his right") + ".", "Stand a few steps in from its inner corner.",
      "Scythe: " + bySlot(s, {H1:"H1 at the butt", H2:"H2 at the point", M1:"M1 relative SW, between the butt and his back", M2:"M2 relative SE, between the point and his back",
        R1:"R1 relative NW, between the butt and his front", R2:"R2 relative NE, between the point and his front",
        MT:"MT directly in front of him", OT:"OT directly behind him"}) + ", close in.",
      "Axe: Party Stack in the middle.", "Not like Raw Steel Trophy's axe, where the party spreads."]};
}
/** onClock: the full fight, where each weapon shows at its own spawn time. Practice shows three,
    then one more with each hit. */
export function ultimateScene(U: JumpSet, onClock = false): Scene {
  return {
    setup:["The party is at 1 HP after Charybdistopia.",
      "Six weapons spawn one after another. The boss resolves them in spawn order.",
      ...(onClock ? [] : ["Three show now. Each hit brings in the next one."]),
      "Look Ahead: where does the first one spawn?", "South and slightly west = clockwise.",
      "South and slightly east = counterclockwise."],
    spawnPlay:true, spawnAhead:3, overlays:U.overlays, bossAt:n => U.states[Math.min(n, U.states.length - 1)], steps:U.steps, party:{slot:U.slot},
    rule:["First weapon south: slightly west = clockwise, slightly east = counterclockwise.",
      "The second is NW or NE. Then the cardinals, ending north.",
      "Use the normal rule for each weapon."]};
}
/** Where the name of the weapon the boss holds goes: under his dot, inside the open rear of his
    hitbox ring. The app's choice. */
export const HELD_TAG: Point = [50, 58.5];
/** The weapon the boss holds for Raw Steel Trophy: the same icon, at the same size, as the
    weapons on the floor, on top of his dot. The app's choice. */
export function heldWeapon(type: JumpWeaponType): Overlay[] {
  const x = BOSS.x, y = BOSS.y;
  // TS note: `t:type` is "axe" or "sword" here. TypeScript checks the object against both
  // matching members of the Overlay union, so one line covers both weapons.
  const icon: Overlay = type === "scythe" ? {t:"scythe", x, y, ux:1, uy:0, dx:0, dy:-1, held:true} : {t:type, x, y, ux:1, uy:0, held:true};
  return [icon, {t:"tag", x:HELD_TAG[0], y:HELD_TAG[1], s:type.toUpperCase()}];
}
/* Raw Steel Trophy, axe: the tanks stack in front of the boss for a shared buster, and the other
   six spread, as on wtfdig (Toxic): the melee just outside his hitbox SW and SE, the ranged at the
   west and east walls, and the healers far out south-southwest and south-southeast. The drill and
   the Learn card pictures both use these spots. */
export const AXE_TANKS: Point = [50, 35];
/** Clock spots, in degrees clockwise from the boss's front: the standard spots on wtfdig and in
    BossMod's preset. The tanks are front and back, and the healers are on his sides. */
export const CLOCK: Record<string, number> = {MT:0, R2:45, H2:90, M2:135, OT:180, M1:225, H1:270, R1:315};
export const AXE_SPREAD_SPOTS: Record<string, Point> = {M1:[37.5, 62.5], M2:[62.5, 62.5], R1:[9, 68.5], R2:[91, 68.5], H1:[34, 84.5], H2:[66, 84.5]};
/** How far from your axe spread spot a click still counts: the app's choice. */
const AXE_SPOT_REACH = 10;
/* Your axe spread area: near your spot, but a spread (6 yalms) away from the other five spread
   spots, so your AoE misses them and theirs misses you. */
export function axeSpread(s: SlotName): Zone {
  const c = AXE_SPREAD_SPOTS[s];
  const holes = Object.entries(AXE_SPREAD_SPOTS).filter(([l]) => l !== s).map(([, q]) => ({q, r:SPREAD_R}));
  const fn = (p: Point): boolean => dist(p, c) <= AXE_SPOT_REACH && holes.every(h => far(p, h.q, h.r));
  const part = (deg: number): Stretch | null => cutOut([[0, AXE_SPOT_REACH]], c, deg, holes)[0] ?? null;
  return {fn, label:c, show:rayArea(c, Array.from({length:361}, (_x, d) => d), part)};
}
/** The axe going off, as you (s) see it: the Shared Tank Buster on the tanks, and a spread on
    each of the other six on their spots. `hits` leaves out your own spread: you take it, and only
    the others must miss you. */
export function axeHits(s: SlotName): {reveal: Overlay[]; hits: Overlay[]} {
  const others = Object.entries(AXE_SPREAD_SPOTS).filter(([l]) => l !== s);
  const hits = [rawSteelBuster(AXE_TANKS), ...others.map(([, p]) => rawSteelImpact(p))];
  return {reveal:[...hits, rawSteelImpact(AXE_SPREAD_SPOTS[s])], hits};
}
/** The tanks side by side in front of the boss, for the axe's Shared Tank Buster. */
export const AXE_TANK_SPOTS: Record<"MT" | "OT", Point> = {MT:[AXE_TANKS[0] - 3, AXE_TANKS[1]], OT:[AXE_TANKS[0] + 3, AXE_TANKS[1]]};
/** The tanks' spots for the scythe's two tank cones, NW and NE (wtfdig). */
export const SCYTHE_TANK_SPOTS: Record<"MT" | "OT", Point> = {MT:[37, 36], OT:[63, 36]};
/** Where the others go for the axe: the tanks together in front, the other six on their spread spots. */
export const axeParty = (s: SlotName): PartySpots => ({...AXE_TANK_SPOTS, ...Object.fromEntries(Object.entries(AXE_SPREAD_SPOTS).filter(([l]) => l !== s))});
/** Where the others go for the scythe: the tanks on their cones, the other five stacked with you. */
export const scytheParty = (s: SlotName): PartySpots =>
  ({...SCYTHE_TANK_SPOTS, ...Object.fromEntries(SLOT_NAMES.filter(x => x !== s && partyOf(x).role !== "Tank").map((x): [SlotName, PartySpot] => [x, "you"]))});
/* Raw Steel Trophy, scythe: three cleaves. A 90-degree cone on each tank (MT at 317 degrees, OT
   at 43), and a 45-degree cone behind him that the rest of the party shares. The party's spot is
   inside that shared cone, outside his hitbox. */
export const SCYTHE_CLEAVES: Overlay[] = [tankCone([50, 50], 317), tankCone([50, 50], 43), sharedCone([50, 50], 180)];
/* Ultimate Trophy Weapons: the four tornadoes on the cardinals, and each one's two baits. Facing
   in from the tornado, the support stands on its left and the DPS on its right, at its edge. */
export const TORNADO_BAITS: readonly {tornado: Point; support: Point; dps: Point}[] = [
  {tornado:[50, 16], support:[58, 8], dps:[42, 8]},
  {tornado:[80, 50], support:[88, 58], dps:[88, 42]},
  {tornado:[50, 84], support:[42, 92], dps:[58, 92]},
  {tornado:[20, 50], support:[12, 42], dps:[12, 58]}];
/** The tornado a weapon at p leaves: the one of TORNADO_BAITS on its cardinal. */
function tornadoNear(p: Point): Point {
  const near = TORNADO_BAITS.find(b => dist(b.tornado, p) < 10);
  if(!near) throw new Error("no tornado spot near the weapon at " + p.join(","));
  return near.tornado;
}
/** Powerful Gust: each tornado cones its two baits. */
export const GUST_CONES: Overlay[] = TORNADO_BAITS.flatMap(({tornado, support, dps}) => [...gust(tornado, support), ...gust(tornado, dps)]);
/** How far from its middle a click on a tornado bait spot still counts. The app's choice. */
const TORNADO_BAIT_R = 6.5;
/** Your tornado bait spot: around `bait`, but never inside the tornado, where you would be knocked
    back. After the answer it shows as the circle with the tornado cut out of it. */
export function tornadoBait(bait: Point, tornado: Point): Zone {
  const outline = Array.from({length:48}, (_, i) => polar(i * 7.5, TORNADO_BAIT_R, bait)).map(p =>
    dist(p, tornado) < TORNADO_R ? addVec(tornado, unit([p[0] - tornado[0], p[1] - tornado[1]]), TORNADO_R) : p);
  return {fn:p => dist(p, bait) <= TORNADO_BAIT_R && dist(p, tornado) >= TORNADO_R, label:bait, show:[{poly:outline}]};
}
/** The Powerful Gust cones on every bait spot but `bait`: the cones that must miss you there. */
export const gustsBut = (bait: Point): Overlay[] =>
  TORNADO_BAITS.flatMap(({tornado, support, dps}) => [support, dps].filter(p => p !== bait).flatMap(p => gust(tornado, p)));
/** The shown spot of the scythe's party stack, south behind the boss. */
const SCYTHE_STACK_AT: Point = [50, 69];
const STACK_EDGE = [-1, -0.5, 0, 0.5, 1].map(k => 180 + k * RAW_STACK_HALF);
export const SCYTHE_STACK: Zone = {
  fn:p => { const v: Point = [p[0] - 50, p[1] - 50], r = Math.hypot(v[0], v[1]); return r >= 11 && r <= 40 && Math.abs(angOf(v) - 180) <= RAW_STACK_HALF; },
  label:SCYTHE_STACK_AT, show:[{poly:[...STACK_EDGE.map(a => POINT_AT(a, 11)), ...[...STACK_EDGE].reverse().map(a => POINT_AT(a, 34))]}]};
/** Each player's tornado bait (Hector's video, 6:25): north MT and R1, east H2 and R2, south OT
    and M2, west H1 and M1. The support stands on the left facing in, the DPS on the right. */
export const TORNADO_BAIT_OF: Record<SlotName, Point> = {
  MT:TORNADO_BAITS[0].support, R1:TORNADO_BAITS[0].dps, H2:TORNADO_BAITS[1].support, R2:TORNADO_BAITS[1].dps,
  OT:TORNADO_BAITS[2].support, M2:TORNADO_BAITS[2].dps, H1:TORNADO_BAITS[3].support, M1:TORNADO_BAITS[3].dps};
/** The tornado a slot baits. */
export const tornadoOf = (x: SlotName): Point => {
  const b = TORNADO_BAIT_OF[x], own = TORNADO_BAITS.find(t => t.support === b || t.dps === b);
  if (!own) throw new Error("no tornado for " + x);
  return own.tornado;
};

/* Raw Steel Trophy's axe for a tank: you and the other tank stack in front of the boss for the
   Shared Tank Buster, while the other six spread (wtfdig: "Stack for TB"). */
export function tankRawAxe(s: SlotName): Scene {
  const spreads = Object.values(AXE_SPREAD_SPOTS).map(p => rawSteelImpact(p)), other = otherTank(s);
  return {setup:["The boss pulls out an axe.", "The two tanks stack for a Shared Tank Buster.", "The other six players each get an AoE, so they spread."],
    boss:BOSS, overlays:heldWeapon("axe"), party:{slot:s},
    steps:[{q:"Click where you stand.", z:{c:AXE_TANKS, r:5}, stand:byTank(s, AXE_TANK_SPOTS),
      a:["In front of the boss, stacked with " + other + ".", "You share the tank buster. The other six spread."],
      // You share the buster on purpose; the six spreads must miss you.
      reveal:[rawSteelBuster(AXE_TANKS), ...spreads], hits:spreads,
      party:{[other]:byTank(other, AXE_TANK_SPOTS), ...AXE_SPREAD_SPOTS}}],
    rule:RAW_STEEL_RULE};
}
/* Raw Steel Trophy's scythe for a tank: a cone on each tank, MT NW and OT NE (wtfdig: "NW for split
   TB", "NE for split TB"), and the party stacks south. */
export function tankRawScythe(s: SlotName): Scene {
  const mine = byTank(s, {MT:0, OT:1}), spot = byTank(s, SCYTHE_TANK_SPOTS), other = otherTank(s);
  return {setup:["The boss pulls out a scythe.", "He cleaves three times.", "One cone on each tank, and one cone the rest of the party shares.", "So the tanks spread, and the rest of the party stacks."],
    boss:BOSS, overlays:heldWeapon("scythe"), party:{slot:s},
    // The radius is the app's choice: the circle takes in wtfdig's spot and stays clear of the other
    // tank's cone and the party's.
    steps:[{q:"Click where you stand.", z:{c:spot, r:8},
      a:[byTank(s, {MT:"NW, in front of the boss, for your own tank cone.", OT:"NE, in front of the boss, for your own tank cone."}), `${other} takes the other cone. The party stacks south.`],
      reveal:SCYTHE_CLEAVES, hits:SCYTHE_CLEAVES.filter((_c, i) => i !== mine),
      party:partyBy(s, x => x === other ? byTank(other, SCYTHE_TANK_SPOTS) : stackedAt(x, SCYTHE_STACK_AT))}],
    rule:SCYTHE_RULE};
}
