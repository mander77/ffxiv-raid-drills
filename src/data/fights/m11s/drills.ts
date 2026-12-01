// Map drills: the arena scenes and the rules that decide each answer zone.

import { addVec, angOf, attackHits, DEG, dist, inArena, inZone, leftOf, polar, thrownTo, unit, zoneCenter } from "../../../geometry";
import { packAround, stackedAt } from "../../../lib/partyRoute";
import { random, shuffle } from "../../../lib/random";
import { restSpot } from "../../../lib/rest";
import { assertEveryKey, byHealer, byRole, bySlot } from "../../../lib/slots";
import { markRole, otherLightParty, partyOf } from "../../../party";
import type { Boss, CircleZone, Drill, Lines, Overlay, PartySpot, PartySpots, Point, PolyShape, RectZone, RuleZone, Scene, SlotName, Step, StepResult, Zone } from "../../../types";
import { ATOMIC_PUDDLE, atomicPuddle, axeHit, axeStack, behindRock, crushingComet, eclipticWrath, eclTowerHit, eyeOfTheHurricane, FLATLINER_KNOCKBACK, FOUR_WAY_HALF, fireAndFury, fireBreath, flatlinerThrow, fourWayFireball, gust, HITBOX, hurricaneLine, isStretched, kickTower, LINE_PORTAL_OUT, lineStack, MAJESTIC_PUDDLE, MELEE_R, massiveMeteor, meteorHit, ORBITAL_LANE, PLATFORM_X, PORTAL_OUT, PUDDLE_R, pairTower, proximityDot, RAW_STACK_HALF, REACH, ROCK_BLAST, ROCK_GAP, rawSteelBuster, rawSteelImpact, rockExplosion, rockShadow, SCYTHE_CLEAR_DEG, SCYTHE_SAFE, SPLIT_HALF_W, SPREAD_R, SWORD_HALF, safeRing, scytheDonut, scytheProteans, sharedCone, shockwave, soakTower, soloTower, spreadHit, swordCross, swordLine, swordPocket, TANK_TOWER_R, TETHER_STRETCH, TORNADO_R, TOWER_KNOCKBACK, TOWER_R, tankCone, towerHit, towerThrow, twoWayFireball, VOID_PUDDLE, WALL_SECOND_FACING, WALL_SPOTS, wallOfFire, wallTrail, wrathLine } from "./attacks";
import { FOUR_WAY_RULE, LINE_STACK_RULE, METEOR_ORDER_RULE, ORBITAL_RULE, RAW_STEEL_RULE, TWO_WAY_RULE, VOID_2_SPREAD_RULE, VOID_2_START_RULE } from "./rules";
import { bossmod } from "./sources";
import { P1, P2, P3, P4 } from "./timeline";

export type WeaponType = "axe" | "sword" | "scythe";
/** One weapon in a jump set. `a` is its direction from the arena center, in degrees clockwise from north.
    `axis`, when set, turns the icon: it is the long side, from the handle end to the tip. */
export interface Weapon { a: number; p: Point; type: WeaponType; where?: string; tornado?: boolean; axis?: Point }
/** Everything a jump-set drill needs: the weapons, where the boss stands after each jump, the steps and the drawing. */
export interface JumpSet { W: Weapon[]; states: Boss[]; steps: Step[]; overlays: Overlay[]; slot: SlotName }

const WEAPON_TYPES: WeaponType[] = ["axe", "sword", "scythe"];
const ORDINALS = ["First", "Second", "Third", "Fourth", "Fifth", "Sixth"];
// TS note: `as const` makes the array read-only and keeps each entry as its exact text type.
/** A weapon spot's direction as the text says it: a cardinal as a word, an intercardinal short. */
const WHERE = ["north", "NE", "east", "SE", "south", "SW", "west", "NW"] as const;
/** A weapon spot: 29 units (11.6 yalms) from the arena center, `a` degrees clockwise from north.
    No source gives the distance: it is the app's choice, close to the spots in Hector's diagram. */
export const atAngle = (a: number): Point => polar(a, 29);
/** Just outside the boss's hitbox: where the first puddle and his butt spot are. */
const OUTSIDE = HITBOX + 4.5;
/** The first Void Stardust puddle: north of the boss, just outside his hitbox. */
export const FIRST_PUDDLE: Point = [50, 50 - OUTSIDE];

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
export function buildJumpSet(s: SlotName, W: Weapon[]): JumpSet {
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
  const scytheAxis = (w: Weapon, i: number): Point => w.axis ?? [-dirs[i][1], dirs[i][0]];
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
  const HW = SWORD_HALF, side = partyOf(s).lp === 1 ? 1 : -1, own = side === 1 ? "left" : "right";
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

/** Every other player, each at the spot `at` gives them. */
const partyBy = (s: SlotName, at: (x: SlotName) => PartySpot): PartySpots =>
  Object.fromEntries(SLOT_NAMES.filter(x => x !== s).map((x): [SlotName, PartySpot] => [x, at(x)]));

/** How far from the boss the party takes its clock spots for the scythe: the healers' spot, 9.5
    units out (the app's choice). */
const SCYTHE_CLOCK_R = 9.5;
/* Where the other players go for a weapon at P (wtfdig): the axe's Party Stack is with you; the
   sword's Light Party stacks are with you for your light party, and for the other one on the
   other healer in the pocket on his other side (`pocket`), the others around them; the scythe's
   proteans put each player on their clock spot (CLOCK) around him, from his front (`front`,
   degrees clockwise from north). */
function weaponParty(s: SlotName, type: WeaponType, P: Point, front: number, pocket: Point, inPocket: (p: Point) => boolean): PartySpots {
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
export function buildAssault(s: SlotName, order?: WeaponType[]): JumpSet {
  return buildJumpSet(s, faceApproach(assaultWeapons(order)));
}

/** Three weapons in a triangle, in the order he takes them: the first, then clockwise. Two are
    90 degrees apart and the third is across from the gap between them, so the gaps are 90, 135 and
    135 (Hector's "triangle format", the owner's choice). No two are ever straight across, so he
    never jumps across the middle: a weapon reached that way would face the middle, as square as
    the first one, and cactbot's "R11S Trophy Weapons" trigger finds the first weapon that way. */
function assaultWeapons(order?: WeaponType[]): Weapon[] {
  const base = 45 * Math.floor(random() * 8);
  const spots = [base, base + 90, base + 225].map((a) => a % 360);
  const a0 = spots[Math.floor(random() * 3)];
  const angles = [a0].concat(spots.filter((a) => a !== a0).sort((x, y) => ((x - a0 + 360) % 360) - ((y - a0 + 360) % 360)));
  // A forced order replaces the shuffle's result, but the shuffle still runs, so the random
  // calls stay the same and a fight code still rebuilds every other part the same way.
  const shuffled = shuffle([...WEAPON_TYPES]), types = order ?? shuffled;
  return angles.map((a, i): Weapon => ({a, p:atAngle(a), type:types[i]}));
}

/** Each weapon faces where the boss jumps to it from: its long side lies square across that
    jump, with its flat side toward him. The first faces the middle, and each other one faces the
    weapon before it. He always lands on the flat side, so the scythe's butt is on his left. */
export function faceApproach(W: Weapon[]): Weapon[] {
  let prev: Point = [50, 50];
  return W.map((w): Weapon => {
    const t = unit([w.p[0] - prev[0], w.p[1] - prev[1]]);
    prev = w.p;
    return {...w, axis:[-t[1], t[0]]};
  });
}

/* Assault Evolved, second set (1:33, after Void Stardust). The boss does not face a weapon until
   his cast starts, but the weapons show the order (cactbot reads it from their facing): the one
   that faces the middle, square to the boss, goes first. Then clockwise. */
export function buildAssault2(s: SlotName, order?: WeaponType[]): JumpSet {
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
  const set = buildJumpSet(s, angles.map((a, i): Weapon => ({a, p:atAngle(a), type:types[i], where:names[i], tornado:i >= 2})));
  set.states[0].f = null;   // no facing arrow, so the spawn order is the only clue
  return {...set, cw};
}

/** A picked weapon order ("sword-axe-scythe") as weapon types, or undefined for Random.
    The picks were checked against the known orders when they were saved. */
const orderFrom = (pick?: string): WeaponType[] | undefined => pick ? pick.split("-") as WeaponType[] : undefined;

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
    rule:["First: the weapon he faces. Then clockwise.",
      "Sword: the pocket on the side he jumped from, " + (partyOf(s).lp === 1 ? "on his left" : "on his right") + ".", "Stand a few steps in from its inner corner.",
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

/* Void Stardust: each puddle goes just outside the previous one, one small step clockwise
   around the boss at c, in his max melee range. The next spot is judged from where the last
   puddle actually dropped. The stack after the third puddle takes the same next spot. */
const CENTER: Point = [50, 50];
function puddleAfter(c: Point = CENTER): (results: StepResult[]) => Zone {
  const rel = (p: Point): Point => [p[0] - c[0], p[1] - c[1]];
  return results => {
    const q: Point = results[results.length - 1].drop ?? [c[0], c[1] - OUTSIDE];
    const rq = Math.min(MELEE_R - 2.5, Math.max(8, Math.hypot(...rel(q))));
    const step = 2 * Math.asin(Math.min(1, (PUDDLE_R + 2.5) / (2 * rq))) / DEG, ia = (angOf(rel(q)) + step) * DEG;
    const ideal: Point = [c[0] + rq * Math.sin(ia), c[1] - rq * Math.cos(ia)];
    const fn = (p: Point): boolean => {
      const dq = dist(p, q), r = Math.hypot(...rel(p)), cw = (angOf(rel(p)) - angOf(rel(q)) + 360) % 360;
      return inArena(p) && dq >= PUDDLE_R && dq <= PUDDLE_R + 6 && r >= 6 && r <= MELEE_R && cw > 3 && cw < 110;
    };
    // Next to a wall the ideal spot can be off the arena. Then the shown spot is the nearest correct one.
    const label = fn(ideal) ? ideal : nearestTo(ideal, fn) ?? ideal;
    return {fn, label, show:[{c:label, r:4.5}]};
  };
}
/** The next puddle around the arena center, as in the first Void Stardust. */
export const nextPuddle = puddleAfter();

/** The point nearest to t (on a half-unit grid) for which fn is true, or null if there is none. */
function nearestTo(t: Point, fn: (p: Point) => boolean): Point | null {
  let best: Point | null = null, bd = Infinity;
  // From the west platform's outer edge to the east one's: the split arena is the widest.
  for(let x = 50 - SPLIT_HALF_W; x <= 50 + SPLIT_HALF_W; x += 0.5) for(let y = 0; y <= 100; y += 0.5){
    const p: Point = [x, y], d = dist(p, t);
    if(d < bd && fn(p)){ best = p; bd = d; }
  }
  return best;
}

/* Areas drawn one ray at a time from a point c, so their outline follows the round edges of the
   boss's reach, a puddle or a spread. A stretch is [lo, hi]: from lo to hi units out along a ray. */
type Stretch = [number, number];
const ray = (deg: number): Point => [Math.sin(deg * DEG), -Math.cos(deg * DEG)];
/** Where the ray from c at `deg` is inside the circle around q with radius rad (from solving
    |c + r * ray - q| = rad for r), or null if it misses. */
function crossCircle(c: Point, deg: number, q: Point, rad: number): Stretch | null {
  const u = ray(deg), v: Point = [q[0] - c[0], q[1] - c[1]], b = u[0] * v[0] + u[1] * v[1], disc = b * b - (v[0] * v[0] + v[1] * v[1] - rad * rad);
  return disc > 0 ? [b - Math.sqrt(disc), b + Math.sqrt(disc)] : null;
}
/** How far the ray from c at `deg` runs before it leaves the arena. */
function toEdge(c: Point, deg: number): number {
  const u = ray(deg), along = (ui: number, ci: number): number => ui > 1e-9 ? (100 - ci) / ui : ui < -1e-9 ? -ci / ui : Infinity;
  return Math.min(along(u[0], c[0]), along(u[1], c[1]));
}
/** The stretches of one ray that are left once the circles are cut out of it, longest first. */
function cutOut(parts: Stretch[], c: Point, deg: number, holes: Array<{q: Point; r: number}>): Stretch[] {
  const longest = (ps: Stretch[]): Stretch[] => ps.filter(([lo, hi]) => hi - lo > 0.3).sort((x, y) => (y[1] - y[0]) - (x[1] - x[0]));
  return holes.reduce((ps: Stretch[], h) => {
    const x = crossCircle(c, deg, h.q, h.r);
    return x ? longest(ps.flatMap(([lo, hi]): Stretch[] => [[lo, Math.min(hi, x[0])], [Math.max(lo, x[1]), hi]])) : ps;
  }, longest(parts));
}
/** The outline of an area seen from c over the rays at `degs`, one degree apart. `part` gives the
    area's stretch of each ray; a ray without one splits the area into pieces. An area all the
    way round with no ray left out is a ring: its outer edge, with the inner edge as a hole. Drawn
    as one polygon, it would show a line where the two edges join. */
function rayArea(c: Point, degs: number[], part: (deg: number) => Stretch | null): PolyShape[] {
  const pieces: PolyShape[] = [];
  let inner: Point[] = [], outer: Point[] = [], split = false;
  const flush = (): void => { if(inner.length > 1) pieces.push({poly:[...inner, ...outer.reverse()]}); inner = []; outer = []; };
  for(const d of degs){
    const f = part(d);
    if(!f){ split = true; flush(); continue; }
    inner.push(polar(d, f[0], c)); outer.push(polar(d, f[1], c));
  }
  if(!split && degs.length > 1 && degs[degs.length - 1] - degs[0] >= 360)
    return [{poly:outer, ...(inner.some(p => dist(p, c) > 0) ? {hole:inner} : {})}];
  flush();
  return pieces;
}

/** The first puddle: within 9 units of `start`, and in the boss's max melee range. */
function firstPuddle(start: Point, c: Point): Zone {
  const fn = (p: Point): boolean => inArena(p) && dist(p, start) <= 9 && dist(p, c) <= MELEE_R;
  const part = (deg: number): Stretch | null => {
    const x = crossCircle(c, deg, start, 9);
    if(!x) return null;
    const f: Stretch = [Math.max(0, x[0]), Math.min(x[1], MELEE_R, toEdge(c, deg))];
    return f[1] - f[0] > 0.3 ? f : null;
  };
  const degs = Array.from({length:361}, (_x, d) => d);
  // Start from a ray that misses, so the area is drawn as one piece.
  const from = degs.find(d => !part(d)) ?? 0;
  return {fn, label:start, show:rayArea(c, degs.map(d => d + from), part)};
}

/* Comet, the spread that can end Void Stardust. Only the tanks and melee have fixed spots,
   at the intercardinals just outside the hitbox. Healers and ranged take any open spot.
   The spots go by the boss's facing f (degrees clockwise from north): MT front left, OT front
   right, M1 back left, M2 back right. In the first Void Stardust he counts as facing north, so
   that is MT NW, OT NE, M1 SW, M2 SE. In the second the spots turn with him (owner, 2026-11-25).
   Each puddle goes off VOID_PUDDLE.life (3) seconds after it drops (BossMod: Cometite, 3.0 s
   cast) and then it is gone. The last one goes off 2 seconds before Comet, so by the spread
   every puddle is gone: the spread does not check them, and the map fades them (puddlesOff). */
const FIXED_SPREAD: {l: string; r: "T" | "D"; off: Point; dir: string}[] = [
  {l:"MT", r:"T", off:[-15, -15], dir:"NW"}, {l:"OT", r:"T", off:[15, -15], dir:"NE"},
  {l:"M1", r:"D", off:[-15, 15], dir:"SW"}, {l:"M2", r:"D", off:[15, 15], dir:"SE"}];
/** How far from a fixed Comet spot a click still counts: the app's choice. */
const COMET_SPOT_REACH = 6;
/** The offset o, turned f degrees clockwise. */
const turned = (o: Point, f: number): Point => {
  const a = f * DEG;
  return [o[0] * Math.cos(a) - o[1] * Math.sin(a), o[0] * Math.sin(a) + o[1] * Math.cos(a)];
};
/** p, moved onto the arena edge if it is past it. A turned spread spot can reach past the wall
    by a fraction of a unit; it stays on the edge, since nobody stands past the wall. */
const onArena = (p: Point): Point => [Math.min(100, Math.max(0, p[0])), Math.min(100, Math.max(0, p[1]))];
/** The tank and melee spread spots around a boss at c, facing f. */
const fixedAround = (c: Point, f = 0): Array<{l: string; r: "T" | "D"; p: Point; dir: string}> => FIXED_SPREAD.map(m => ({...m, p:onArena(addVec(c, turned(m.off, f)))}));
/** The tank and melee marks on their spread spots around a boss at c, facing f. */
export const spreadMarks = (c: Point = CENTER, f = 0): Overlay[] => fixedAround(c, f).map((m): Overlay => ({t:"mark", x:m.p[0], y:m.p[1], l:m.l, r:m.r}));
export const FIXED_SPREAD_MARKS = spreadMarks();
/** The open ground in front of, right of, behind and left of a boss at c facing f, between the fixed spots. */
const gapsAround = (c: Point, f = 0): Point[] => ([[0, -33], [33, 0], [0, 33], [-33, 0]] as Point[]).map(o => addVec(c, turned(o, f)));
const far = (p: Point, q: Point, d: number): boolean => dist(p, q) >= d;
/** The spot `deg` degrees clockwise from north and r units out from the arena center. */
const POINT_AT = (deg: number, r: number): Point => polar(deg, r);

/* The healers and ranged spread anywhere open: out of the hitbox and not on a tank or melee
   spot. A spread is 6 yalms (15 units), so a spot closer than that to a tank or
   melee spot hits them. The map draws the open ground as four slices, one for each side of the
   boss (front, right, back and left, between the fixed spots), out to the arena edge. The shown
   spot, where the moving marker runs, is H1's gap on his left or H2's on his right: west and
   east when he faces north. */
/** True when p is open ground for Comet's spread around a boss at c facing f: out of his hitbox
    and a spread away from every tank and melee spot. */
const cometOpen = (c: Point, f: number): (p: Point) => boolean => {
  const fixed = fixedAround(c, f);
  return p => inArena(p) && far(p, c, HITBOX + 2.5) && fixed.every(m => far(p, m.p, SPREAD_R));
};
/** An open spot near t: the first one on rings going out from it, half a unit apart. Quicker than
    nearestTo, for the other players' spots, which need no exact nearest. */
function nearOpen(t: Point, fn: (p: Point) => boolean): Point | null {
  for (let r = 0.5; r <= 60; r += 0.5)
    for (let a = 0; a < 360; a += 10) { const p = polar(a, r, t); if (fn(p)) return p; }
  return null;
}
/** Where the other players spread for Comet: the tanks and melee on their fixed spots, each
    healer in their own gap, R1 in the gap in front of him and R2 in the gap behind him (owner,
    2026-11-27). */
/** The other healer, for a healer's answer. A melee's answer needs its own value here before its
    role is ready (bySlot makes that a type error). */
export const otherHealer = (s: SlotName): SlotName => byHealer<SlotName>(s, {H1:"H2", H2:"H1"});

function cometParty(s: SlotName, c: Point, f: number): PartySpots {
  const spots: PartySpots = {...openSpots(c, f)};
  delete spots[s];
  for (const m of fixedAround(c, f)) if (m.l !== s) spots[m.l as SlotName] = m.p;
  return spots;
}
/** The players who spread to the open gaps, in the order they pick one. */
const OPEN_SLOTS = ["H1", "H2", "R1", "R2"] as const;
/** The Comet spots of the healers and ranged around a boss at c facing f: each in their first open
    gap that nobody before them took (H1, H2, R1, then R2), or the open spot nearest it. Next to a
    wall a gap can be off the arena, so two players could fall back to one gap: each takes a spot
    of their own, and a player's drill shows the same spot the others see them on. A gap next to a
    wall takes a search, so each pattern is found once. */
function openSpots(c: Point, f: number): Record<"H1" | "H2" | "R1" | "R2", Point> {
  const key = [c[0], c[1], f].join(), known = OPEN_SPOTS.get(key);
  if (known) return known;
  const open = cometOpen(c, f), gaps = gapsAround(c, f), spots: Partial<Record<"H1" | "H2" | "R1" | "R2", Point>> = {};
  // A mark a little in from the wall, so all of it shows: the app's choice.
  const free = (p: Point): boolean => open(p) && Math.min(p[0], p[1], 100 - p[0], 100 - p[1]) >= MARK_APART / 2 && Object.values(spots).every(q => !q || dist(p, q) >= MARK_APART);
  for (const x of OPEN_SLOTS) {
    const pref = OPEN_GAPS[x].map(i => gaps[i]);
    spots[x] = pref.find(free) ?? nearOpen(pref[0], free) ?? pref[0];
  }
  assertEveryKey(OPEN_SLOTS, spots);
  OPEN_SPOTS.set(key, spots);
  return spots;
}
const OPEN_SPOTS = new Map<string, Record<"H1" | "H2" | "R1" | "R2", Point>>();

/** How far apart two players' Comet spots are at least, so both marks show: a mark is 4.8 units
    across. The app's choice. */
const MARK_APART = 5;
/** The gaps each healer and ranged prefers for Comet, first choice first: H1 the one on his left,
    H2 on his right, R1 the one in front of him, R2 behind him (owner, 2026-11-27). */
const OPEN_GAPS = {H1:[3, 1, 0, 2], H2:[1, 3, 0, 2], R1:[0, 2, 3, 1], R2:[2, 0, 1, 3]} as const;
/** Your slot as one who spreads in the gaps for Comet: a healer or a ranged. */
const openSpotter = (s: SlotName): "H1" | "H2" | "R1" | "R2" => {
  if (s !== "H1" && s !== "H2" && s !== "R1" && s !== "R2") throw new Error(`${s} has a fixed Comet spot`);
  return s;
};

export function cometSpread(s: SlotName, c: Point = CENTER, f = 0): (results: StepResult[]) => RuleZone {
  const fixed = fixedAround(c, f);
  const fn = cometOpen(c, f);
  const holes = fixed.map(m => ({q:m.p, r:SPREAD_R}));
  const part = (deg: number): Stretch | null => cutOut([[HITBOX + 2.5, toEdge(c, deg)]], c, deg, holes)[0] ?? null;
  const slices = [0, 90, 180, 270].flatMap(a => rayArea(c, Array.from({length:91}, (_x, i) => f + a - 45 + i), part));
  // Your shown spot: the one the others see you on (openSpots).
  const label = openSpots(c, f)[openSpotter(s)];
  const zone: RuleZone = {fn, label, show:slices};
  return () => zone;
}

/** Fire and Fury: the boss, facing north, cleaves his front and back. */
export const FIRE_AND_FURY: Overlay[] = fireAndFury([50, 50], 0);

/* Orbital Omen, simplified to 4 lanes each way. Each set fires one north lane and one east lane,
   and each lane fires once. The #2 lines always cross in one of the four middle squares, at a
   corner of the boss's hitbox (the owner; Hector's video shows it). The other sets come in any order. */
export function buildOrbital(): {overlays: Overlay[]; steps: Step[]} {
  // V[i] is the column (0-3) the #(i+1) north portal fires down. H[i] is the row the #(i+1) east portal fires across.
  const order = (): number[] => { const n = shuffle([1, 2])[0], rest = shuffle([0, 1, 2, 3].filter(x => x !== n)); return [rest[0], n, rest[1], rest[2]]; };
  const V = order(), H = order();
  // Four lanes each way span the arena, so a lane is a quarter of it (BossMod OrbitalOmenRect).
  const W = ORBITAL_LANE;
  const lane = (n: number, vert: boolean): RectZone => vert ? {rect:[n * W, 0, (n + 1) * W, 100]} : {rect:[0, n * W, 100, (n + 1) * W]};
  const inV = (p: Point, n: number): boolean => p[0] >= n * W && p[0] <= (n + 1) * W;
  const inH = (p: Point, n: number): boolean => p[1] >= n * W && p[1] <= (n + 1) * W;
  /* Hector's dodge: stay in the four middle squares against the boss hitbox and cross it
     to whichever middle square the next lines miss. */
  const mid = (p: Point): boolean => p[0] >= W && p[0] <= 3 * W && p[1] >= W && p[1] <= 3 * W;
  const side = (p: Point): boolean => Math.abs(p[0] - 50) > Math.abs(p[1] - 50);
  const misses = (p: Point, sets: number[]): boolean => sets.every(i => !inV(p, V[i]) && !inH(p, H[i]));
  const cellRect = (c: number, r: number): RectZone => ({rect:[c * W, r * W, (c + 1) * W, (r + 1) * W]});
  const spot = (c: number, r: number): Point => [c === 1 ? 38 : 62, r === 1 ? 44 : 56];
  const c2 = V[1], r2 = H[1];
  /** The middle squares that the lines of these sets miss. */
  const safeSquares = (sets: number[]): RectZone[] =>
    [1, 2].flatMap(c => [1, 2].filter(r => sets.every(i => V[i] !== c && H[i] !== r)).map(r => cellRect(c, r)));
  const overlays: Overlay[] = [];
  V.forEach((n, i) => { overlays.push({t:"guide", x:n * W + W / 2, y:0, x2:n * W + W / 2, y2:100}, {t:"portal", x:n * W + W / 2, y:2.6, vert:true, n:i + 1}); });
  H.forEach((n, i) => { overlays.push({t:"guide", x:0, y:n * W + W / 2, x2:100, y2:n * W + W / 2}, {t:"portal", x:97.4, y:n * W + W / 2, vert:false, n:i + 1}); });
  const lanes = (sets: number[]): Overlay[] =>
    sets.flatMap((i): Overlay[] => [{t:"lane", rect:lane(V[i], true).rect}, {t:"lane", rect:lane(H[i], false).rect}]);
  // The last spot: back where the #2 lines crossed. The #3 and #4 lines both miss it.
  const last: Zone = {fn:p => mid(p) && misses(p, [2, 3]), label:spot(c2, r2), show:safeSquares([2, 3])};
  return {
    overlays,
    steps:[
      {q:"Before the #1 lines and Fire and Fury: where do you stand?",
        z:{fn:p => mid(p) && side(p) && misses(p, [0]), label:spot(c2, r2), show:safeSquares([0])},
        a:["At his side, in max melee.", "Pick a middle square the #1 lines miss.", "Best start: the square where the #2 lines cross."],
        reveal:[...FIRE_AND_FURY, ...lanes([0])]},
      {q:"The #1 lines and Fire and Fury went off. The #2 lines are next. Where do you go?",
        z:{fn:p => mid(p) && misses(p, [1]), label:spot(3 - c2, 3 - r2), show:safeSquares([1])},
        a:["Cross under the boss to the opposite middle square.", "The #2 lines miss it."],
        reveal:lanes([1])},
      {q:"The #2 lines went off. Where do you go now?", z:last,
        a:["Cross back to where the #2 lines crossed.", "The #3 and #4 lines miss it, so stay there."],
        reveal:lanes([2])},
      {q:"The #3 lines went off. The #4 lines are next. Where now?", z:last,
        a:["Stay there.", "The #4 lines miss it too."],
        reveal:lanes([3])}
    ]
  };
}

/* Void Stardust: three puddles, then the spread (Comet) or the stack (Crushing Comet). Every
   puddle and the stack go around the boss in his max melee range. The stack takes the next
   spot clockwise, where a fourth puddle would go, so it is clear of the third puddle. `c` is
   where the boss stands, `start` is the first puddle spot with its answer, and `f` is his
   facing, which turns the spread spots. `spreadMore` adds lines to the spread answer. */
const NORTH_START = {p:FIRST_PUDDLE, a:["North of the boss, in max melee."]};
function voidSteps(s: SlotName, spread: boolean, c: Point = CENTER, start = NORTH_START, f = 0, spreadMore: Lines = []): Step[] {
  const next = puddleAfter(c);
  const fixed = fixedAround(c, f), tankMeleeSpreads = fixed.map(m => spreadHit(m.p)), mine = fixed.find(m => m.l === s);
  // The whole party drops its puddles together and stacks together (the owner, 2026-11-27).
  const withYou = Object.fromEntries(SLOT_NAMES.filter(x => x !== s).map((x): [SlotName, PartySpot] => [x, "you"]));
  return [
    // Until the first puddle drops, a puddle-sized circle is on every player (BossMod VoidStardustBait).
    {q:"Where do you drop the first puddle?", z:firstPuddle(start.p, c), a:start.a, drop:VOID_PUDDLE, bait:VOID_PUDDLE.r, party:withYou},
    {q:"Second puddle?", zf:next, a:["Just outside your first puddle, one small step clockwise.", "Stay in max melee."], drop:VOID_PUDDLE, party:withYou},
    {q:"Third puddle?", zf:next, a:["Just outside the second puddle, clockwise again.", "Stay in max melee."], drop:VOID_PUDDLE, party:withYou},
    spread && mine ? fixedCometStep(s, mine, c, f, spreadMore)
    : spread
      ? {q:"Puddles done. Comet: every player spreads. Tanks and melee go to fixed spots. Where do you go?",
          zf:cometSpread(s, c, f), puddlesOff:true,
          // The tanks and melee go to their fixed spots as soon as Comet is asked: those spots
          // give nothing away. The others spread once you have.
          party:cometParty(s, c, f), early:["MT", "OT", "M1", "M2"],
          // Comet's spread circles: yours, and the tanks' and melee's on their fixed spots, which must miss you.
          revealAt:p => [spreadHit(p), ...tankMeleeSpreads], hits:tankMeleeSpreads,
          a:["Any open spot. Healers and ranged have no fixed spread spot.", "Keep away from the tank and melee spots.", ...spreadMore]}
      : {q:"Puddles done. Where does the party stack?", zf:next, revealAt:p => [crushingComet(p)], party:withYou,
          a:["Stack one more step clockwise, just past the third puddle.", "Stay in max melee."]}];
}

/** Comet for a tank or a melee: your fixed spot (MT NW, OT NE, M1 SW, M2 SE, turned with the boss),
    with the others on theirs. Every other player's spread must miss you. */
function fixedCometStep(s: SlotName, mine: {p: Point; dir: string}, c: Point, f: number, spreadMore: Lines): Step {
  const party = cometParty(s, c, f);
  const spots = Object.values(party).flatMap(p => p === undefined || p === "you" ? [] : [p]), others = spots.map(spreadHit);
  // Near your spot, on the arena, and a spread away from every other player.
  const holes = spots.map(q => ({q, r:SPREAD_R}));
  const fn = (p: Point): boolean => dist(p, mine.p) <= COMET_SPOT_REACH && inArena(p) && holes.every(h => far(p, h.q, h.r));
  const part = (deg: number): Stretch | null => {
    const reach = Math.min(COMET_SPOT_REACH, toEdge(mine.p, deg));
    return reach > 0.3 ? cutOut([[0, reach]], mine.p, deg, holes)[0] ?? null : null;
  };
  return {q:"Puddles done. Comet: every player spreads. Tanks and melee go to fixed spots. Where do you go?",
    z:{fn, label:mine.p, show:rayArea(mine.p, Array.from({length:361}, (_x, d) => d), part)}, puddlesOff:true, party, early:(["MT", "OT", "M1", "M2"] as const).filter(x => x !== s),
    revealAt:p => [spreadHit(p), ...others], hits:others,
    a:[`Your fixed spot: ${f ? "relative " : ""}${mine.dir}, in max melee.`, "Tanks and melee have fixed spread spots.", ...spreadMore]};
}

/** Who has Crushing Comet's stack marker: one of the two healers, at random (cactbot's
    stackMarkerOn; the owner: always a healer). */
export const randomStackHealer = (s: SlotName): SlotName => {
  const yours = random() < 0.5;
  if (partyOf(s).role === "Healer") return yours ? s : otherHealer(s);
  return yours ? "H1" : "H2";
};

/** Crushing Comet's stack marker on the healer `on`, from the stack step (`at`) until the party
    stacks. The party drops its puddles together, so the healer stands with you. */
function cometMark(s: SlotName, on: SlotName, at: number): Scene["headMark"] {
  return {on:{t:"mark", x:50, y:50, l:on, r:"H"}, you:on === s, n:1, at, follow:true};
}

/** Comet's spread marker on you, from the spread step (`at`) until you spread. It shows on your
    last spot (cactbot's head marker 008B: a spread marker on every player). */
function spreadMarker(s: SlotName, at: number): Scene["headMark"] {
  return {on:{t:"mark", x:50, y:50, l:s, r:markRole(partyOf(s).role)}, you:true, at, follow:true, marker:"spread", all:true};
}

/* The first Void Stardust runs straight into the second weapon set: the weapons are already
   out, so the party finds the first one early, to know how far the run is after the stack or
   spread. Then the scene goes on through all three weapons of this second set, so one drill
   covers the whole stretch. */
export function voidIntoWeapons(s: SlotName, spread: boolean, A: JumpSet, stackOn: SlotName = s): Scene {
  const first = A.W[0], where = WHERE[Math.round(first.a / 45) % 8];
  const steps: Step[] = [
    // Look ahead: you spot the first weapon now, so you know where to run when the puddles are
    // done, but you go to A for the first puddle, not to the weapon.
    {q:"Look Ahead: which weapon goes first after Void Stardust? Click it.", z:{c:first.p, r:9}, lookAhead:true,
      a:["The " + first.type + ", " + where + ": its flat side is square to the boss.",
        "If it is far: use Sprint, a movement ability or Expedient."]},
    ...voidSteps(s, spread),
    // The weapons start here, and the puddles are gone.
    {...A.steps[0], clearDrops:true, q:"The " + (spread ? "spread" : "stack") + " went off. The boss goes to the first weapon. Click where you go.",
      a:[...A.steps[0].a, "Too far? Use Sprint or a movement ability.", "A scholar can use Expedient for the party."]}];
  steps.push(...A.steps.slice(1));
  return {
    setup:["The second set of weapons is out. Each one faces where he will jump from.",
      "Void Stardust: three puddles drop under every player, one after another.",
      spread ? "After the third: a spread marker on every player (Comet)." : "After the third: a Party Stack on a healer (Crushing Comet).",
      "The boss goes to the first weapon.",
      "Then clockwise to the other two."],
    ordered:true,
    overlays:A.overlays.map(o => ({...o, spawn:undefined})),   // no fading: these steps are not one per weapon
    // The boss stays in the middle for the pick, the puddles and the stack or spread (5 steps).
    // Then his cast starts and he faces the first weapon, as the fight shows from 1:26.7.
    bossAt:n => n === 5 ? {...A.states[0], f:first.a} : A.states[Math.max(0, Math.min(n - 5, A.states.length - 1))],
    headMark:spread ? spreadMarker(s, 4) : cometMark(s, stackOn, 4),
    steps, party:{slot:s},
    rule:["Look Ahead: find the first weapon before the puddles.", "Its flat side is square to the boss.",
      "Puddles: start north. Each one just outside the last, clockwise, in max melee.",
      spread ? "Comet spread fixed spots: MT NW, OT NE, M1 SW, M2 SE." : "Stack one more step clockwise, just past the third puddle.",
      "If the first weapon is far: use Expedient, Sprint or a movement ability.",
      "Then the other two weapons, clockwise. Use the normal rule for each."]};
}

/* The second Void Stardust: the same puddles, ending the other way from the first one. The boss
   stays on the third weapon of the second set: he does not jump to the middle until Dance of
   Domination (cactbot's "--middle--"). The first puddle drops 2.3 seconds after the third weapon,
   so the group stands at his butt, directly behind him, and drops it there. The puddles then go
   clockwise around him. A spread uses the same tank and melee spots as the first time, turned
   with him: his front is relative north (owner, 2026-11-25). */
/** The spot directly behind the boss, at his butt, just outside his hitbox. */
export function behind(boss: Boss): Point {
  const f = (boss.f ?? 0) * DEG;
  return [boss.x - OUTSIDE * Math.sin(f), boss.y + OUTSIDE * Math.cos(f)];
}
export function voidAgain(s: SlotName, spread: boolean, boss: Boss, stackOn: SlotName = s): Scene {
  const c: Point = [boss.x, boss.y], butt = behind(boss);
  return {
    setup:["Void Stardust (Second Time). The boss stays on the third weapon.",
      "The party stands directly behind the boss.",
      "Drop the first puddle there. Then two more.",
      spread ? "Then a spread (Comet)." : "Then a Party Stack on a healer (Crushing Comet).",
      "It is always the opposite of the first."],
    ordered:true,
    boss, overlays:[], steps:voidSteps(s, spread, c, {p:butt, a:["Directly behind the boss, in max melee."]}, boss.f ?? 0, VOID_2_SPREAD_RULE),
    headMark:spread ? spreadMarker(s, 3) : cometMark(s, stackOn, 3), party:{slot:s},
    rule:[...VOID_2_START_RULE,
      "Each one just outside the last, clockwise around him.",
      ...(spread ? VOID_2_SPREAD_RULE : ["Stack one more step clockwise, just past the third puddle."]),
      "The second Void Stardust is always the opposite of the first."]};
}

/* ---------- map drills ---------- */
export const BOSS: Boss = {x:50, y:50, f:0};
/** Where the name of the weapon the boss holds goes: under his dot, inside the open rear of his
    hitbox ring. The app's choice. */
export const HELD_TAG: Point = [50, 58.5];
/** The weapon the boss holds for Raw Steel Trophy: the same icon, at the same size, as the
    weapons on the floor, on top of his dot. The app's choice. */
export function heldWeapon(type: WeaponType): Overlay[] {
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
/* Dance of Domination, with the open side south: the cuts in the floor, and the four pair spots
   from wtfdig (Toxic), all clear of the 10-yalm Hurricane Explosion lines along the cuts. */
export const DANCE_LINES = [{x:0, y:12, x2:100, y2:12}, {x:12, y:0, x2:12, y2:100}, {x:88, y:0, x2:88, y2:100},
  {x:0, y:0, x2:100, y2:100}, {x:100, y:0, x2:0, y2:100}, {x:50, y:0, x2:50, y2:100}];
export const DANCE_PAIRS: Record<string, Point> = {MT:[27.5, 50], OT:[72.5, 50], H1:[31.5, 93.5], H2:[68.5, 93.5]};
/** Clock spots, in degrees clockwise from the boss's front: the standard spots on wtfdig and in
    BossMod's preset. The tanks are front and back, and the healers are on his sides. */
export const CLOCK: Record<string, number> = {MT:0, R2:45, H2:90, M2:135, OT:180, M1:225, H1:270, R1:315};
export const AXE_SPREAD_SPOTS: Record<string, Point> = {M1:[37.5, 62.5], M2:[62.5, 62.5], R1:[9, 68.5], R2:[91, 68.5], H1:[34, 84.5], H2:[66, 84.5]};
/** How far from your axe spread spot a click still counts: the app's choice. */
const AXE_SPOT_REACH = 10;
/* Your axe spread area: near your spot, but a spread (6 yalms) away from the other five spread
   spots, so your AoE misses them and theirs misses you. */
function axeSpread(s: SlotName): Zone {
  const c = AXE_SPREAD_SPOTS[s];
  const holes = Object.entries(AXE_SPREAD_SPOTS).filter(([l]) => l !== s).map(([, q]) => ({q, r:SPREAD_R}));
  const fn = (p: Point): boolean => dist(p, c) <= AXE_SPOT_REACH && holes.every(h => far(p, h.q, h.r));
  const part = (deg: number): Stretch | null => cutOut([[0, AXE_SPOT_REACH]], c, deg, holes)[0] ?? null;
  return {fn, label:c, show:rayArea(c, Array.from({length:361}, (_x, d) => d), part)};
}
/** The axe going off, as you (s) see it: the Shared Tank Buster on the tanks, and a spread on
    each of the other six on their spots. `hits` leaves out your own spread: you take it, and only
    the others must miss you. */
function axeHits(s: SlotName): {reveal: Overlay[]; hits: Overlay[]} {
  const others = Object.entries(AXE_SPREAD_SPOTS).filter(([l]) => l !== s);
  const hits = [rawSteelBuster(AXE_TANKS), ...others.map(([, p]) => rawSteelImpact(p))];
  return {reveal:[...hits, rawSteelImpact(AXE_SPREAD_SPOTS[s])], hits};
}
/** The tanks side by side in front of the boss, for the axe's Shared Tank Buster. */
const AXE_TANK_SPOTS: Record<"MT" | "OT", Point> = {MT:[AXE_TANKS[0] - 3, AXE_TANKS[1]], OT:[AXE_TANKS[0] + 3, AXE_TANKS[1]]};
/** The tanks' spots for the scythe's two tank cones, NW and NE (wtfdig). */
const SCYTHE_TANK_SPOTS: Record<"MT" | "OT", Point> = {MT:[37, 36], OT:[63, 36]};
/** Where the others go for the axe: the tanks together in front, the other six on their spread spots. */
const axeParty = (s: SlotName): PartySpots => ({...AXE_TANK_SPOTS, ...Object.fromEntries(Object.entries(AXE_SPREAD_SPOTS).filter(([l]) => l !== s))});
/** Where the others go for the scythe: the tanks on their cones, the other five stacked with you. */
const scytheParty = (s: SlotName): PartySpots =>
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
function tornadoBait(bait: Point, tornado: Point): Zone {
  const outline = Array.from({length:48}, (_, i) => polar(i * 7.5, TORNADO_BAIT_R, bait)).map(p =>
    dist(p, tornado) < TORNADO_R ? addVec(tornado, unit([p[0] - tornado[0], p[1] - tornado[1]]), TORNADO_R) : p);
  return {fn:p => dist(p, bait) <= TORNADO_BAIT_R && dist(p, tornado) >= TORNADO_R, label:bait, show:[{poly:outline}]};
}
/** The Powerful Gust cones on every bait spot but `bait`: the cones that must miss you there. */
const gustsBut = (bait: Point): Overlay[] =>
  TORNADO_BAITS.flatMap(({tornado, support, dps}) => [support, dps].filter(p => p !== bait).flatMap(p => gust(tornado, p)));
/** The shown spot of the scythe's party stack, south behind the boss. */
const SCYTHE_STACK_AT: Point = [50, 69];
const STACK_EDGE = [-1, -0.5, 0, 0.5, 1].map(k => 180 + k * RAW_STACK_HALF);
const SCYTHE_STACK: Zone = {
  fn:p => { const v: Point = [p[0] - 50, p[1] - 50], r = Math.hypot(v[0], v[1]); return r >= 11 && r <= 40 && Math.abs(angOf(v) - 180) <= RAW_STACK_HALF; },
  label:SCYTHE_STACK_AT, show:[{poly:[...STACK_EDGE.map(a => POINT_AT(a, 11)), ...[...STACK_EDGE].reverse().map(a => POINT_AT(a, 34))]}]};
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
const ECL_METEORS: readonly EclMeteors[] = ["nw-se", "ne-sw"];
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
function kickScene(s: SlotName, way: "party" | "tanks"): Scene {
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
    rule:["The tanks soak it with invulns, or the party soaks it.", ...byRole(s, {Healer:["Heal between the hits."], Melee:["Tanks invuln it? Stay in max melee."], Ranged:["Tanks invuln it? Stay out of the tower."],
      Tank:["Invulns? One tank soaks each set; you and your co-tank pick the order."]})]};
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
  return {setup:["Tanks and melee stack under the boss.", "Healers and ranged stay out to bait the markers.",
      "Two get markers. Two proximity AoEs land in opposite corners.",
      "Marked? Drop four fire puddles along your wall, then two just inside them.", "Then wait by the boss while the others soak the towers."],
    // The others wait in the rest formation, and go to their corners as you answer: three corners
    // taken would leave only yours.
    boss:BOSS, overlays:[], party:{slot:s}, ecl:plan,
    steps:[
      {q:"Where do you stand?", z:{c:ECL_START[s], r:9}, a:[START_CORNER[s].toUpperCase() + ", outside."],
        party:partyBy(s, x => partyOf(x).role === "Tank" || partyOf(x).role === "Melee" ? underBoss(x) : ECL_START[x as EclBaiter]),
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
type Wall = "north" | "east" | "south" | "west";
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
/** The Ecliptic towers going off: the towers at `spots`, the ones at the indexes in `solo` solo towers. */
const towerHits = (spots: readonly Point[], solo: readonly number[]): Overlay[] => spots.map((p, i) => eclTowerHit(p, solo.includes(i)));
/** A corner at random, for a Practice try with no puddles. */
const randomCorner = (): EclCorner => ECL_CORNERS[Math.floor(random() * ECL_CORNERS.length)];
/** Where your Ecliptic Stampede ends: your puddles' wall, or the corner your tether ends in. */
export type EclPlace = EclWall | EclCorner;
const isEclCorner = (p: EclPlace): p is EclCorner => ECL_CORNERS.some(c => c === p);
/** Where every other player stands as the tether lines go off: the start of the fireballs. */
const eclEnds = (plan: EclPlan): Partial<Record<SlotName, Point>> =>
  Object.fromEntries(SLOT_NAMES.filter(x => x !== plan.slot).map(x => [x, eclEnd(plan, x)]));
/** A fireball drill's try: your place ("none" rolls a corner), the proximity AoEs that left your
    puddles where they are, and who did what. */
function eclFireTry(s: EclBaiter, v: string | null): [EclPlace, EclMeteors, EclPlan] {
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
function randomStart(s: EclBaiter, wall: EclWall | "none"): EclStart {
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
  const TANK_PAIRS = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]] as const;
  const tanks: readonly number[] = TANK_PAIRS[Math.floor(random() * TANK_PAIRS.length)];
  const others = BAITERS.filter(w => w !== s);
  const mate = others[Math.floor(random() * others.length)];
  const marked = others.filter(w => w !== mate);
  // The two-player towers, clockwise from A: you take the first, or the second when you go counterclockwise.
  const pairSpots = ECL_CORNERS.filter((_c, i) => !tanks.includes(i));
  const cw = BAITERS.indexOf(s) < BAITERS.indexOf(mate), mine = pairSpots[cw ? 0 : 1], tower = ECL_TOWER_AT[mine];
  const towers = ECL_CORNERS.map((c, i): Overlay => tanks.includes(i) ? soloTower(ECL_TOWER_AT[c]) : pairTower(ECL_TOWER_AT[c]));
  const wall = PORTAL_FOR[corner], portal = ECL_PORTAL[wall], stand = CORNER_STAND[corner];
  const portals = (Object.keys(ECL_PORTAL) as Wall[]).map((w): Overlay => {
    const [x, y] = ECL_PORTAL[w];
    return {t:"portal", x, y, vert:w === "north" || w === "south"};
  });
  // The plan for the others: the marked players' walls (northOf), and the other tethers' corners.
  const plan = eclPlan(s, [marked[0], marked[1]], meteors, corner), soakers = eclSoakers(plan, tanks);
  /** A marked player's puddle spot i along their wall. */
  const onWall = (x: SlotName, i: number): Point => wallSpots(x === plan.north ? "north" : "south", meteors)[i];
  const isMarked = (x: SlotName): boolean => x === plan.north || x === plan.south;
  const why = s === "H1" ? "H1 always takes the first two-player tower clockwise from A."
    : s === "R2" ? "R2 always takes the first two-player tower counterclockwise from A."
    : cw ? `${mate} is in the middle with you. You come first, so you go clockwise.`
    : `${mate} is in the middle too: ${mate} comes first and goes clockwise, so you go counterclockwise.`;
  const towerSpots = ECL_CORNERS.map(c => ECL_TOWER_AT[c]), hitsOf = towerHits(towerSpots, tanks);
  return {setup:["Tanks and melee stack under the boss.", "Healers and ranged stay out to bait the markers.",
      "Not marked? Join them under the boss, then soak a two-player tower dead center.", "Its tether goes to you: stretch it to a corner."],
    boss:BOSS, overlays:[], party:{slot:s}, ecl:plan,
    // Your tether shows from the tether step (index 3) and follows you. No stretch distance is
    // known for it (BossMod only baits the line), so it never shows as stretched.
    tether:{portal, you:{t:"mark", x:tower[0], y:tower[1], l:s, r:markRole(partyOf(s).role)}, from:3, fixed:true},
    steps:[
      {q:"Where do you stand?", z:{c:ECL_START[s], r:9}, a:[START_CORNER[s].toUpperCase() + ", outside."],
        party:partyBy(s, x => partyOf(x).role === "Tank" || partyOf(x).role === "Melee" ? underBoss(x) : ECL_START[x as EclBaiter]),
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
      {q:`A tether from the ${wall} portal. Where do you stretch it?`, z:CORNER_BOX[corner], stand, cue:portals,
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
/** The four Ecliptic tether portals, as the arena draws them. */
const eclPortals = (): Overlay[] => (Object.keys(ECL_PORTAL) as Wall[]).map((w): Overlay => {
  const [x, y] = ECL_PORTAL[w];
  return {t:"portal", x, y, vert:w === "north" || w === "south"};
});
/** A melee's spot in a two-player tower: near its edge spot, but out of the dead-center spot of
    the healer or ranged (ECL_SOAK_R from the middle), so the tether goes to them. */
function meleeTowerZone(tower: Point, edge: Point): Zone {
  const hole = [{q:tower, r:ECL_SOAK_R}];
  const part = (deg: number): Stretch | null => cutOut([[0, ECL_SOAK_R]], edge, deg, hole).find(f => f[0] < 0.01) ?? null;
  return {fn:p => dist(p, edge) <= ECL_SOAK_R && dist(p, tower) > ECL_SOAK_R, label:edge, show:rayArea(edge, Array.from({length:361}, (_x, d) => d), part)};
}
export function meleeEclScene(s: SlotName, meteors: EclMeteors = ECL_METEORS[Math.floor(random() * ECL_METEORS.length)]): Scene & {ecl: EclPlan} {
  const TANK_PAIRS = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]] as const;
  const tanks: readonly number[] = TANK_PAIRS[Math.floor(random() * TANK_PAIRS.length)];
  const marked = shuffle([...BAITERS]).slice(0, 2) as [EclBaiter, EclBaiter];
  const plan = eclPlan(s, marked, meteors), soakers = eclSoakers(plan, tanks);
  const cw = partyOf(s).lp === 1, pairSpots = ECL_CORNERS.filter((_c, i) => !tanks.includes(i)), mine = pairSpots[cw ? 0 : 1];
  const edge = towerEdge(ECL_TOWER_AT[mine]), wait = POINT_AT(cw ? 225 : 135, 5);
  const towers = ECL_CORNERS.map((c, i): Overlay => tanks.includes(i) ? soloTower(ECL_TOWER_AT[c]) : pairTower(ECL_TOWER_AT[c]));
  const isMarked = (x: SlotName): boolean => x === plan.north || x === plan.south;
  const onWall = (x: SlotName, i: number): Point => wallSpots(x === plan.north ? "north" : "south", meteors)[i];
  const towerSpots = ECL_CORNERS.map(c => ECL_TOWER_AT[c]), hitsOf = towerHits(towerSpots, tanks);
  return {setup:["Tanks and melee stack under the boss.", "Healers and ranged stay out to bait the markers.",
      "Then soak a two-player tower, on its edge by the boss.", "The others take the tethers: wait under the boss."],
    boss:BOSS, overlays:[], party:{slot:s, start:Object.fromEntries(BAITERS.map(w => [w, ECL_START[w]]))}, ecl:plan,
    steps:[
      {q:"Ecliptic Stampede starts. Where do you stand?", z:{c:CENTER, r:HITBOX},
        a:["Under the boss, with the tanks.", "Melee never get the puddle markers."],
        party:partyBy(s, x => partyOf(x).role === "Tank" || partyOf(x).role === "Melee" ? "you" : ECL_START[x as EclBaiter]),
        // The markers come as you get there, on two of the healers and ranged.
        reveal:startMarkers(marked), hits:[]},
      {q:`${marked[0]} and ${marked[1]} are marked. Where do you stay while they drop their puddles?`, z:{c:CENTER, r:HITBOX}, cue:proximityDots(meteors),
        a:["Under the boss, with the tanks.", "The marked players drop their puddles along the north and south walls."],
        party:partyBy(s, x => isMarked(x) ? onWall(x, 0) : "you")},
      {q:"Towers. Which one do you soak?", z:meleeTowerZone(ECL_TOWER_AT[mine], edge), stand:edge, cue:[...allPuddles(meteors), ...towers],
        party:partyBy(s, x => isMarked(x) ? onWall(x, 5) : soakers[x] ?? underBoss(x)),
        a:[`The ${mine.toUpperCase()} two-player tower, on its edge by the boss.`,
          cw ? "M1 takes the first two-player tower clockwise from A." : "M2 takes the first two-player tower counterclockwise from A.",
          "A healer or ranged stands dead center, so the tether goes to them."],
        // The towers go off: you soak your own, and the other three must miss you.
        reveal:hitsOf, hits:hitsOf.filter((_h, i) => ECL_CORNERS[i] !== mine)},
      {q:"The others take the tethers. Where do you wait?", z:{c:wait, r:3.5}, cue:eclPortals(),
        a:[cw ? "SW, under the boss." : "SE, under the boss.", "No tether goes to you, and the four tether lines miss you."],
        party:partyBy(s, x => eclEnd(plan, x)), reveal:eclWraths(), hits:eclWraths()}],
    rule:["Melee: stack under the boss with the tanks.", "Two-player tower: on its edge by the boss. M1 clockwise from A, M2 counterclockwise.",
      "Then wait under the boss: M1 SW, M2 SE."]};
}

/** The fireballs for a melee: the start is random, as a melee has no wall or corner of its own. */
function meleeFireTry(s: SlotName): [EclMeteors, EclPlan] {
  const meteors = ECL_METEORS[Math.floor(random() * ECL_METEORS.length)];
  return [meteors, eclPlan(s, shuffle([...BAITERS]).slice(0, 2) as [EclBaiter, EclBaiter], meteors)];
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
      a:[west ? "The west Line Stack, under the boss." : "The east Line Stack, under the boss.", "You bait it: the others stand behind you."],
      reveal:[twoWayFireball([50, 50], [0, 50]), twoWayFireball([50, 50], [100, 50])], hits:[twoWayFireball([50, 50], west ? [100, 50] : [0, 50])]}],
    rule:TWO_WAY_RULE};
}
/** Four-way Fireball for a melee: bait SW (M1) or SE (M2) on the edge of his hitbox (wtfdig). */
export function meleeFourWayScene(s: SlotName, [meteors, plan]: [EclMeteors, EclPlan] = meleeFireTry(s)): Scene {
  const deg = partyOf(s).lp === 1 ? 225 : 135;
  return {setup:["You waited by the boss.", "The boss casts Four-way Fireball: Pair Stacks on the four closest players."], ordered:true,
    boss:BOSS, overlays:allPuddles(meteors), party:{slot:s, start:eclEnds(plan)},
    steps:[{q:"Which Pair Stack do you take?", party:fireballParty(plan, true),
      z:fourWayNear(deg, {c:POINT_AT(deg, dist(FOUR_WAY_NEAR.north.c, CENTER)), r:FOUR_WAY_NEAR.north.r}),
      a:[deg === 225 ? "SW, under the boss." : "SE, under the boss."],
      reveal:[315, 45, 225, 135].map(a => fourWayFireball([50, 50], POINT_AT(a, 10))),
      hits:[315, 45, 225, 135].filter(a => a !== deg).map(a => fourWayFireball([50, 50], POINT_AT(a, 10)))}],
    rule:FOUR_WAY_RULE};
}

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
const FLATLINER_WEST = ["Close to the boss, on his west side, a little south.", "You get knocked to the west platform, south end."];
const FLATLINER_EAST = ["Close to the boss, on his east side, a little south.", "You get knocked to the east platform, south end."];
const LINEUP_WEST = ["West platform (light party 1), south end.", "Healers and melee go south."];
const LINEUP_EAST = ["East platform (light party 2), south end.", "Healers and melee go south."];
/** The same for the ranged, who go north with the tanks. */
const FLATLINER_NW = ["Close to the boss, on his west side, a little north.", "You get knocked to the west platform, north end."];
const FLATLINER_NE = ["Close to the boss, on his east side, a little north.", "You get knocked to the east platform, north end."];
const LINEUP_NW = ["West platform (light party 1), north end.", "Tanks and ranged go north."];
const LINEUP_NE = ["East platform (light party 2), north end.", "Tanks and ranged go north."];
/** Your platform for the first towers: light party 1 west, light party 2 east (Hector No Buddies). */
export const homeSide = (s: SlotName): SplitSide => partyOf(s).lp === 1 ? "west" : "east";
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
const SPLIT_SOAK = 2;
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
const towerPortal = (side: SplitSide, towerEnd: SplitEnd, portalSide: SplitSide): Point =>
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
const randomEnd = (): SplitEnd => random() < 0.5 ? "north" : "south";
const randomSide = (): SplitSide => random() < 0.5 ? "west" : "east";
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
const SLOT_NAMES: readonly SlotName[] = ["MT", "OT", "H1", "H2", "M1", "M2", "R1", "R2"];
/** A quadrant of the split arena: a platform and its end. */
export interface Quad { side: SplitSide; end: SplitEnd }
/** Where each player resolves one round of tethers and markers: their quadrant, and whether they
    have a tether. Every quadrant holds one tethered player and one marker. */
export type SplitPlan = Record<SlotName, Quad & {tether: boolean}>;
/** Both rounds. */
export interface SplitPlans { r1: SplitPlan; r2: SplitPlan }
/** The first towers (Hector No Buddies): light party 1 west, light party 2 east; tanks and ranged
    north, healers and melee south. */
const firstTower = (x: SlotName): Quad => ({side:partyOf(x).lp === 1 ? "west" : "east", end:partyOf(x).role === "Tank" || partyOf(x).role === "Ranged" ? "north" : "south"});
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
const lineupZone = (side: SplitSide, end: SplitEnd = "south"): RectZone =>
  ({rect:end === "south" ? [PLATFORM_X[side][0], 52, PLATFORM_X[side][1], 92] : [PLATFORM_X[side][0], 8, PLATFORM_X[side][1], 48]});
/** Where a player stands at the lineup: their pair's spot, the support in the middle of it and the
    DPS beside them (Hector's video, 12:23: "stay roughly in pairs"). */
const lineupSpot = (x: SlotName): Point => {
  const q = firstTower(x), c = zoneCenter(lineupZone(q.side, q.end));
  return partyOf(x).role === "Tank" || partyOf(x).role === "Healer" ? c : stackedAt(x, c);
};
/** Where a player stands before Flatliner, so it throws them to their lineup spot. */
const flatlinerSpotOf = (x: SlotName): Point => {
  const q = firstTower(x), z = flatlinerSpot(q.side, q.end), c = "fn" in z ? z.label : zoneCenter(z);
  return partyOf(x).role === "Tank" || partyOf(x).role === "Healer" ? c : stackedAt(x, c);
};
/** Before Flatliner: the spots up to max melee from which its knockback, straight out from the
    arena's center, lands you in your lineup spot. The best one lands you in its middle. */
function flatlinerSpot(side: SplitSide, end: SplitEnd = "south"): Zone {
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
    rule:["All four on a platform stack.", byRole(s, {Healer:"Mitigate and heal between the hits.", Melee:"Mitigate between the hits.", Ranged:"Mitigate between the hits.", Tank:"Mitigate between the hits."})]};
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
    rule:["He grabs the platform he faces.", "Get knocked to the other platform.", "Go to its far outer corner, away from his turn."]};
}
// TS note: the `Drill[]` annotation is what checks every drill below. Each build function
// must return a Scene, so a missing field or a misspelled one is a compile error.
/* Meteorain: where each meteor lands, as a rock. The spots are the app's choice, on the intercard
   lines, at the distances measured in Hector's guide video (https://youtu.be/w1uuwzhyf5A, 9:02 to
   12:04) and close to wtfdig's picture of the second set: the rocks near the boss are in his max
   melee, not under him (the owner, November 25). The SW row runs out along one line, so the
   three rocks there block Triple Tyrannhilation together. */
export const METEOR_ROCKS = {
  /** M1's, the first set. */
  ne: polar(45, 20),
  /** M2's, the first set: the start of the SW row. */
  sw: polar(225, 15.5),
  /** The best spot for H1's, the second set. Any spot NW in max melee is correct. */
  nw: polar(315, 20),
  /** H2's, the second set: farther out on the SW row. */
  sw2: [26, 74] as Point,
  /** R1's, the third set: the end of the SW row. */
  sw3: [10, 90] as Point,
  /** R2's, the third set. */
  ne2: polar(45, 18),
} as const;
/** How far from the boss the party stacks behind a rock to break it. The app's choice, from the video. */
export const BEHIND_ROCK = 30;
/** A rock on the arena. */
const rock = ([x, y]: Point): Overlay => ({t:"rock", x, y});
/** Where you hide from Triple Tyrannhilation: in the shadow of the last rock of the SW row. Each
    Shockwave breaks the nearest rock, so only the last one still blocks the third. */
const TRIPLE_HIDE: Zone = {
  fn:p => inArena(p) && behindRock(CENTER, METEOR_ROCKS.sw3, p),
  label:[5, 96],
  show:[{poly:rockShadow(CENTER, METEOR_ROCKS.sw3)}]};
/** The SW row's rocks, nearest the boss first: the order the Shockwaves break them. */
const SW_ROW = [METEOR_ROCKS.sw, METEOR_ROCKS.sw2, METEOR_ROCKS.sw3] as const;
/** Shockwave n (from 1): it hits all but the shadow of the nearest rock still standing, then
    cracks that rock: it blocks no more hits. A rock cracked by the Shockwave before is gone, and so
    is the NE rock, which the fourth Line Stack broke and which exploded. */
const tripleHit = (n: number): Overlay[] => [shockwave(CENTER, SW_ROW[n - 1]), {t:"rock", x:METEOR_ROCKS.ne2[0], y:METEOR_ROCKS.ne2[1], state:"gone"},
  ...SW_ROW.slice(0, n).map(([x, y], i): Overlay => ({t:"rock", x, y, state:i === n - 1 ? "broken" : "gone"}))];
/* Two rocks closer than ROCK_GAP explode. The melee drop the first set close to METEOR_ROCKS.ne
   (M1) and METEOR_ROCKS.sw (M2), within these radii; the healers' areas keep ROCK_GAP from every
   spot a melee may have dropped on (the owner, 2026-11-28). The radii are the app's choice. */
const M1_METEOR_R = 5, M2_METEOR_R = 2.5;
/** How far from the SW row's end R1 drops the third set (R1_METEOR). The app's choice. */
const R1_METEOR_R = 5;
/** True when a meteor dropped at p lands far enough from R1's rock at the SW row's end, wherever
    R1 dropped it (the owner, 2026-11-29: the ranged keep ROCK_GAP from the healers too). */
const clearOfRowEnd = (p: Point): boolean => dist(p, METEOR_ROCKS.sw3) >= ROCK_GAP + R1_METEOR_R;
/** True when a meteor dropped at p lands far enough from M2's SW rock, wherever M2 dropped it. */
const clearOfSwRock = (p: Point): boolean => dist(p, METEOR_ROCKS.sw) >= ROCK_GAP + M2_METEOR_R;
/** True when a meteor dropped at p lands far enough from M1's NE rock, wherever M1 dropped it. */
const clearOfNeRock = (p: Point): boolean => dist(p, METEOR_ROCKS.ne) >= ROCK_GAP + M1_METEOR_R;
/** The two melee rocks as holes, for the pictures of the healers' areas. */
const MELEE_ROCK_HOLES = [{q:METEOR_ROCKS.sw, r:ROCK_GAP + M2_METEOR_R}, {q:METEOR_ROCKS.ne, r:ROCK_GAP + M1_METEOR_R}];
/** H1's meteor: anywhere NW of the boss in his max melee, from 290 to 345 degrees, a ROCK_GAP
    from both melee rocks. The ends near west and near north lose the part too close to them. */
const H1_METEOR: Zone = {
  fn:p => { const r = dist(p, CENTER), a = angOf([p[0] - 50, p[1] - 50]); return r >= HITBOX && r <= MELEE_R && a >= 290 && a <= 345 && clearOfSwRock(p) && clearOfNeRock(p); },
  label:METEOR_ROCKS.nw,
  show:rayArea(CENTER, Array.from({length:56}, (_x, i) => 290 + i), deg => cutOut([[HITBOX, MELEE_R]], CENTER, deg, MELEE_ROCK_HOLES)[0] ?? null)};
/** The size of H2's drop spot around METEOR_ROCKS.sw2. The app's choice. */
const H2_METEOR_R = 8;
/** H2's meteor: SW, around METEOR_ROCKS.sw2, but never too close to M2's SW rock. Its picture is
    the circle with the part too close to the rock cut off along the gap. */
const H2_METEOR: Zone = {
  fn:p => dist(p, METEOR_ROCKS.sw2) <= H2_METEOR_R && clearOfSwRock(p) && clearOfRowEnd(p),
  label:METEOR_ROCKS.sw2,
  // The circle, with the parts too close to M2's rock and to R1's cut off along each gap.
  show:[{poly:Array.from({length:36}, (_, i): Point => {
    const q = polar(i * 10, H2_METEOR_R, METEOR_ROCKS.sw2), push = (c: Point, r: number): Point => addVec(c, unit([q[0] - c[0], q[1] - c[1]]), r);
    return !clearOfSwRock(q) ? push(METEOR_ROCKS.sw, ROCK_GAP + M2_METEOR_R) : !clearOfRowEnd(q) ? push(METEOR_ROCKS.sw3, ROCK_GAP + R1_METEOR_R) : q;
  })}]};
/** Foregone Fatality's tethers: two portals on random cardinals, each tethered to one of the two
    newest rocks. The MT picks up the tether to the northern rock and the OT the southern one
    (Hector's guide video, 9:51 to 11:40). Each tank stands TANK_ALONG of the way from the portal
    to the rock: the app's choice, clear of the rocks and of the party. When the tether runs past
    the boss, that spot can be inside his hitbox, where the tank would take a meteor marker from the
    players who bait under him; then the tank stands closer to the portal, out of the hitbox. The hits do not cleave, so the tanks' spots do not matter to the party. */
const TANK_ALONG = 0.7;
/** How far outside the boss's hitbox a tank on a tether stands at least: the app's choice. */
const TANK_CLEAR = 2.5;
/** The two tanks, who each pick up a tether. */
const TANKS = ["MT", "OT"] as const;
function fatality(north: Point, south: Point): {overlays: Overlay[]; tanks: Record<"MT" | "OT", Point>; lines: Record<"MT" | "OT", {portal: Point; rock: Point}>} {
  const [a, b] = shuffle<Wall>(["north", "east", "south", "west"]);
  const tanks: Partial<Record<"MT" | "OT", Point>> = {}, lines: Partial<Record<"MT" | "OT", {portal: Point; rock: Point}>> = {};
  const overlays = ([[a, north, "MT"], [b, south, "OT"]] as const).flatMap(([w, rockAt, l]): Overlay[] => {
    const p = ECL_PORTAL[w], along = (k: number): Point => addVec(p, [rockAt[0] - p[0], rockAt[1] - p[1]], k);
    let k = TANK_ALONG;
    while (dist(along(k), CENTER) < HITBOX + TANK_CLEAR) k -= 0.05;
    const tank = along(k);
    tanks[l] = tank;
    lines[l] = {portal:p, rock:rockAt};
    return [{t:"portal", x:p[0], y:p[1], vert:w === "north" || w === "south"}, {t:"tether", x:p[0], y:p[1], x2:tank[0], y2:tank[1], fixed:true}];
  });
  assertEveryKey(TANKS, tanks);
  assertEveryKey(TANKS, lines);
  return {overlays, tanks, lines};
}
/** The tanks in front of the party for the first Line Stack, under the boss, so they are the
    first hit and clear of the party behind them (wtfdig puts them inside his hitbox). The spots
    are the app's choice. */
export const FIRST_STACK_TANKS: Record<"MT" | "OT", Point> = {MT:polar(300, 9), OT:polar(330, 9)};
/** Where the melee and ranged stand in the second set's Line Stack, behind the NE rock (wtfdig;
    Hector's video, 10:41: "everyone else is going to take the line stack in the northeast"). */
const NE_STACK_AT = (x: SlotName): Point => stackedAt(x, stackBehind(45));
/** The meteor markers on two DPS of the party, `a` and `b`, while the first step is asked: they
    go when the meteors land. `at` is where `a` drops theirs. */
const meteorBaiters = (a: SlotName, b: SlotName, [x, y]: Point): Scene["headMark"] =>
  ({on:{t:"mark", x, y, l:a, r:"D"}, also:[b], you:false, marker:"meteor"});
/** The two healers' meteors, for the one who is not you. */
const otherHealerRock = (s: SlotName): Point => byHealer(s, {H1:METEOR_ROCKS.sw2, H2:METEOR_ROCKS.nw});
/** Where the party stands for a Line Stack behind the rock at angle `deg`, and the line through it. */
const stackBehind = (deg: number): Point => polar(deg, BEHIND_ROCK);
const lineThrough = (deg: number): Overlay => lineStack(CENTER, stackBehind(deg));

/** Each player's Dance of Domination pair spot: the four pairs of wtfdig, the support on its
    spot and the DPS beside them (MT with M1, OT with M2, H1 with R1, H2 with R2). Your partner
    stands with you. */
const DANCE_PARTNER: Record<SlotName, SlotName> = {MT:"M1", M1:"MT", OT:"M2", M2:"OT", H1:"R1", R1:"H1", H2:"R2", R2:"H2"};
/** The support of a slot's Dance of Domination pair: the tank or healer, whose spot is the pair's. */
const danceSupport = (x: SlotName): SlotName => partyOf(x).role === "Tank" || partyOf(x).role === "Healer" ? x : DANCE_PARTNER[x];
function danceParty(s: SlotName): PartySpots {
  return partyBy(s, x => {
    if (DANCE_PARTNER[x] === s) return "you";
    const support = danceSupport(x);
    return support === x ? DANCE_PAIRS[x] : stackedAt(x, DANCE_PAIRS[support]);
  });
}
/** How far from a pair spot a click still counts, at most: the app's choice. */
const DANCE_PAIR_R = 5;
/** A pair spot's correct area: a circle around it, as big as DANCE_PAIR_R allows while it stays
    clear of every Hurricane Explosion line. The inner spots (MT and M1, OT and M2) sit close to
    two lines, so theirs is smaller. A circle turns with the drill, as an area made of a rule
    would not. */
function dancePairZone(c: Point): CircleZone {
  const lines = DANCE_LINES.map(l => hurricaneLine([l.x, l.y], [l.x2, l.y2]));
  const clear = (r: number): boolean => Array.from({length:72}, (_x, k) => polar(k * 5, r, c)).every(p => lines.every(o => !attackHits(o, p)));
  let r = DANCE_PAIR_R;
  while (r > 0.5 && !clear(r)) r -= 0.25;
  return {c, r};
}
/** Dance of Domination's rule: the pairs of your role's kind (wtfdig). */
const DANCE_SUPPORT_RULE = ["H1 and R1: relative SW.", "H2 and R2: relative SE."];
const DANCE_MELEE_RULE = ["MT and M1: relative west, the inner spot.", "OT and M2: relative east, the inner spot."];
/** Each player's tornado bait (Hector's video, 6:25): north MT and R1, east H2 and R2, south OT
    and M2, west H1 and M1. The support stands on the left facing in, the DPS on the right. */
const TORNADO_BAIT_OF: Record<SlotName, Point> = {
  MT:TORNADO_BAITS[0].support, R1:TORNADO_BAITS[0].dps, H2:TORNADO_BAITS[1].support, R2:TORNADO_BAITS[1].dps,
  OT:TORNADO_BAITS[2].support, M2:TORNADO_BAITS[2].dps, H1:TORNADO_BAITS[3].support, M1:TORNADO_BAITS[3].dps};
/** The tornado a slot baits. */
const tornadoOf = (x: SlotName): Point => {
  const b = TORNADO_BAIT_OF[x], own = TORNADO_BAITS.find(t => t.support === b || t.dps === b);
  if (!own) throw new Error("no tornado for " + x);
  return own.tornado;
};

/** A meteor dropped in max melee (the melee's, and R2's): within `rad` of its rock spot, and in
    max melee. Its picture is that circle, cut to max melee. */
function meleeMeteor(rock: Point, rad: number): Zone {
  const inMelee = (p: Point): boolean => dist(p, CENTER) >= HITBOX && dist(p, CENTER) <= MELEE_R;
  const deg = angOf([rock[0] - 50, rock[1] - 50]), half = Math.ceil(Math.asin(rad / dist(rock, CENTER)) / DEG);
  const part = (d: number): Stretch | null => {
    const x = crossCircle(CENTER, d, rock, rad);
    if (!x) return null;
    const f: Stretch = [Math.max(x[0], HITBOX), Math.min(x[1], MELEE_R)];
    return f[1] - f[0] > 0.3 ? f : null;
  };
  return {fn:p => dist(p, rock) <= rad && inMelee(p), label:rock, show:rayArea(CENTER, Array.from({length:2 * half + 1}, (_x, i) => deg - half + i), part)};
}
/** M1's meteor: NE of the boss in his max melee (wtfdig), at METEOR_ROCKS.ne. */
const M1_METEOR = meleeMeteor(METEOR_ROCKS.ne, M1_METEOR_R);
/** M2's meteor: SW, next to his hitbox, at METEOR_ROCKS.sw: the start of the SW row. */
const M2_METEOR = meleeMeteor(METEOR_ROCKS.sw, M2_METEOR_R);
/** How far from the boss's middle the melee bait the first meteors: closer than the tanks in
    front of him (FIRST_STACK_TANKS, 9 units), so the markers go to the melee. The app's choice. */
const MELEE_BAIT_R = 7;
/** Where the party waits for the first Line Stack, NW behind the tanks, while the melee bait. */
const FIRST_STACK: Point = polar(315, MELEE_R);

/* Meteorain's first set, for a melee: you bait a meteor under the boss, then drop it NE (M1) or
   SW (M2) in max melee, as the first Line Stack goes off NW through the rest of the party (wtfdig:
   "Melees close to bait meteors, then go NE/SW"). */
function meleeFirstMeteor(s: SlotName): Scene {
  const ne = partyOf(s).lp === 1, other = otherLightParty(s), otherRock = ne ? METEOR_ROCKS.sw : METEOR_ROCKS.ne;
  const party = (x: SlotName, with_: PartySpot): PartySpot => x === "MT" || x === "OT" ? FIRST_STACK_TANKS[x] : x === other ? with_ : stackedAt(x, FIRST_STACK);
  return {setup:["The melee bait the first two meteors.", "The markers go on the two players closest to the boss.", "The first Line Stack goes off NW, behind the tanks."], ordered:true,
    // The tanks go in front once you answer: their spot is a tank's answer.
    boss:BOSS, overlays:[], party:{slot:s},
    // Both melee carry a meteor marker from the markers until the drop (cactbot's "--Meteor Markers 1--").
    headMark:{on:{t:"mark", x:50, y:50, l:s, r:"D"}, also:[other], you:true, at:1, follow:true, marker:"meteor"},
    steps:[
      {q:"The melee bait the first meteors. Where do you go?", z:{c:CENTER, r:MELEE_BAIT_R},
        a:["Under the boss.", "Be one of the two closest players, so the marker goes to you."], party:partyBy(s, x => party(x, "you"))},
      {q:"You have a meteor marker. Where do you drop it?", z:ne ? M1_METEOR : M2_METEOR,
        a:ne ? ["NE, in max melee."] : ["SW, at the inner edge of max melee.", "It starts the SW row of rocks."],
        party:partyBy(s, x => party(x, otherRock)),
        revealAt:p => [meteorHit(p), rock(p)],
        // The first Line Stack goes NW through the party as the meteors land.
        reveal:[lineThrough(315), meteorHit(otherRock), rock(otherRock)], hits:[lineThrough(315), meteorHit(otherRock)]}],
    rule:[...METEOR_ORDER_RULE, "M1 drops NE, M2 drops SW, both in max melee.", "M2's rock starts the SW row: drop it at the inner edge of max melee."]};
}

/* Meteorain's second set, for a melee or a ranged: the healers bait and drop theirs, and you stack
   behind the NE rock with the others, so the Line Stack breaks it (wtfdig: "Stand in NE line stack
   behind meteor"). */
function secondLineStack(s: SlotName): Scene {
  const tethers = fatality(METEOR_ROCKS.ne, METEOR_ROCKS.sw), healerRock = {H1:METEOR_ROCKS.nw, H2:METEOR_ROCKS.sw2} as const;
  return {setup:["Healers bait the second set of meteors.", "Two rocks are already down in max melee: one NE and one SW.", "Everyone else takes the Line Stack NE."],
    boss:BOSS, overlays:[rock(METEOR_ROCKS.ne), rock(METEOR_ROCKS.sw)],
    // The melee are still by the rocks they dropped, and the healers go in for the markers.
    party:{slot:s, start:Object.fromEntries(Object.entries({...FIRST_STACK_TANKS, M1:METEOR_ROCKS.ne, M2:METEOR_ROCKS.sw,
      H1:stackedAt("H1", CENTER), H2:stackedAt("H2", CENTER)}).filter(([x]) => x !== s))},
    // Both healers carry their meteor markers until they drop them.
    headMark:{on:{t:"mark", x:METEOR_ROCKS.nw[0], y:METEOR_ROCKS.nw[1], l:"H1", r:"H"}, also:["H2"], you:false, marker:"meteor"},
    steps:[{q:"Healers bait the second meteors. Where do you stand for the Line Stack?", z:{c:stackBehind(45), r:7},
      a:["NE, behind the NE rock.", "The Line Stack breaks the rock. Then walk out of its explosion."],
      cue:tethers.overlays,
      party:partyBy(s, x => x === "MT" || x === "OT" ? tethers.tanks[x] : x === "H1" || x === "H2" ? healerRock[x] : "you"),
      reveal:[lineThrough(45), meteorHit(healerRock.H1), rock(healerRock.H1), meteorHit(healerRock.H2), rock(healerRock.H2), rockExplosion(METEOR_ROCKS.ne)],
      hits:[meteorHit(healerRock.H1), meteorHit(healerRock.H2)]}],
    rule:LINE_STACK_RULE};
}

/** R1's meteor, the third set: far SW, at the end of the SW row, in line with the other two rocks
    (wtfdig: "drop SW far in line with other two meteors"). The radius is the app's choice. */
const R1_METEOR: Zone = {c:METEOR_ROCKS.sw3, r:R1_METEOR_R};
/** R2's meteor: NE, in max melee (wtfdig: "drop NE"), where the fourth Line Stack breaks it. */
const R2_METEOR = meleeMeteor(METEOR_ROCKS.ne2, 4);
/** Where a ranged baits the third meteors: under the boss, but out of the broken NE rock, which
    explodes (ExplosionComet) just after the markers come. Its 8 yalms reach the boss's middle. */
const THIRD_BAIT: Zone = {
  fn:p => dist(p, CENTER) <= HITBOX && dist(p, METEOR_ROCKS.ne) > ROCK_BLAST,
  // The shown spot is the app's choice: south of his middle, clear of a tank on a tether from the south portal.
  label:polar(180, 8),
  show:rayArea(CENTER, Array.from({length:361}, (_x, d) => d + 45), deg => cutOut([[0, HITBOX]], CENTER, deg, [{q:METEOR_ROCKS.ne, r:ROCK_BLAST}])[0] ?? null)};
/* Meteorain's third set, for a ranged: you bait a meteor under the boss, then drop it far SW (R1)
   or NE (R2), as the third Line Stack goes off NW through the rest of the party (wtfdig: "Ranged
   close to bait meteors, then go NE/SW"; Hector's video, 11:02 to 11:15). */
function rangedThirdMeteor(s: SlotName): Scene {
  const sw = partyOf(s).lp === 1, other = otherLightParty(s), otherRock = sw ? METEOR_ROCKS.ne2 : METEOR_ROCKS.sw3;
  const tethers = fatality(METEOR_ROCKS.nw, METEOR_ROCKS.sw2);
  /** The others: the tanks on their tethers, the other ranged with you or on their rock, the rest
      in the Line Stack behind the NW rock. */
  const party = (x: SlotName, ranged: PartySpot): PartySpot => x === "MT" || x === "OT" ? tethers.tanks[x] : x === other ? ranged : stackedAt(x, stackBehind(315));
  return {setup:["The ranged bait the third set.", "Rocks: NW (from H1), and a row of two SW.", "The third Line Stack goes off NW, behind the NW rock."], ordered:true,
    // The NE rock, which the second Line Stack broke, is still there until it explodes.
    boss:BOSS, overlays:[{t:"rock", x:METEOR_ROCKS.ne[0], y:METEOR_ROCKS.ne[1], state:"broken", until:0}, rock(METEOR_ROCKS.nw), rock(METEOR_ROCKS.sw), rock(METEOR_ROCKS.sw2), ...tethers.overlays],
    // The healers are by their rocks and the melee behind the NE rock, where the second set left them.
    party:{slot:s, start:{...tethers.tanks, H1:METEOR_ROCKS.nw, H2:METEOR_ROCKS.sw2, M1:NE_STACK_AT("M1"), M2:NE_STACK_AT("M2")}},
    // Both ranged carry a meteor marker from the markers until the drop (cactbot's "--Meteor Markers 3--").
    headMark:{on:{t:"mark", x:50, y:50, l:s, r:"D"}, also:[other], you:true, at:1, follow:true, marker:"meteor"},
    steps:[
      {q:"The ranged bait the third meteors. Where do you go?", z:THIRD_BAIT,
        a:["Under the boss, away from the NE rock.", "Be one of the two closest players, so the marker goes to you.", "The broken NE rock explodes now: stay out of it."],
        party:partyBy(s, x => party(x, "you")), reveal:[rockExplosion(METEOR_ROCKS.ne)], hits:[rockExplosion(METEOR_ROCKS.ne)]},
      {q:"You have a meteor marker. Where do you drop it?", z:sw ? R1_METEOR : R2_METEOR,
        a:sw ? ["Far SW, at the end of the SW row.", "In line with the other two SW rocks."] : ["NE, in max melee.", "The last Line Stack breaks it."],
        party:partyBy(s, x => party(x, otherRock)),
        revealAt:p => [meteorHit(p), rock(p)],
        // The third Line Stack breaks the NW rock as the meteors land; it explodes 3 seconds later.
        reveal:[lineThrough(315), rockExplosion(METEOR_ROCKS.nw), meteorHit(otherRock), rock(otherRock)],
        hits:[lineThrough(315), rockExplosion(METEOR_ROCKS.nw), meteorHit(otherRock)]}],
    rule:[...METEOR_ORDER_RULE, "R1 drops far SW, at the end of the SW row.", "R2 drops NE, in max melee."]};
}

/** The other tank. */
const otherTank = (s: SlotName): "MT" | "OT" => s === "MT" ? "OT" : "MT";
/** A tank's own value: MT's or OT's. */
const byTank = <T>(s: SlotName, v: Record<"MT" | "OT", T>): T => {
  if (s !== "MT" && s !== "OT") throw new Error(`${s} is not a tank`);
  return v[s];
};

/* Raw Steel Trophy's axe for a tank: you and the other tank stack in front of the boss for the
   Shared Tank Buster, while the other six spread (wtfdig: "Stack for TB"). */
function tankRawAxe(s: SlotName): Scene {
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
function tankRawScythe(s: SlotName): Scene {
  const mine = byTank(s, {MT:0, OT:1}), spot = byTank(s, SCYTHE_TANK_SPOTS), other = otherTank(s);
  return {setup:["The boss pulls out a scythe.", "He cleaves three times.", "One cone on each tank, and one cone the rest of the party shares.", "So the tanks spread, and the rest of the party stacks."],
    boss:BOSS, overlays:heldWeapon("scythe"), party:{slot:s},
    // The radius is the app's choice: the circle takes in wtfdig's spot and stays clear of the other
    // tank's cone and the party's.
    steps:[{q:"Click where you stand.", z:{c:spot, r:8},
      a:[byTank(s, {MT:"NW, in front of the boss, for your own tank cone.", OT:"NE, in front of the boss, for your own tank cone."}), `${other} takes the other cone. The party stacks south.`],
      reveal:SCYTHE_CLEAVES, hits:SCYTHE_CLEAVES.filter((_c, i) => i !== mine),
      party:partyBy(s, x => x === other ? byTank(other, SCYTHE_TANK_SPOTS) : stackedAt(x, SCYTHE_STACK_AT))}],
    rule:["Scythe: three cleaves.", "The tanks spread to the front: MT NW, OT NE.", "The party stacks behind."]};
}

/* Great Wall of Fire: two line busters the tanks share, one in front and one behind on the line
   (BossMod Firewall, a wild charge). The first goes north with the MT in front, the second 45
   degrees clockwise with the OT in front (the owner, 2026-11-29). Each line leaves a fire trail
   that goes off a few seconds later (WallExplosion). */
/** Where each tank stands at each step of Great Wall of Fire: in front and behind on the first line
    (north, MT in front), then on the second (45 degrees clockwise, OT in front), then off the line,
    back to his front (the owner, 2026-11-29). */
const WALL_TANKS: ReadonlyArray<Record<"MT" | "OT", Point>> = [
  {MT:polar(0, WALL_SPOTS.front), OT:polar(0, WALL_SPOTS.back)},
  {MT:polar(WALL_SECOND_FACING, WALL_SPOTS.back), OT:polar(WALL_SECOND_FACING, WALL_SPOTS.front)},
  {MT:polar(330, 17), OT:polar(300, 17)},
];
/** A tank, or a player who is not one. */
const isTank = (x: SlotName): x is "MT" | "OT" => x === "MT" || x === "OT";

function wallOfFireScene(s: SlotName): Scene {
  const other = otherTank(s), spot = (j: number, x: SlotName): Point => isTank(x) ? WALL_TANKS[j][x] : restSpot(x, BOSS, REACH);
  return {setup:["Great Wall of Fire: two Shared Tank Busters, each a line from the boss.", "The tanks share each one: one in front, one behind on the line.", "Each line leaves a fire trail that goes off a few seconds later."],
    ordered:true, boss:BOSS, overlays:[], party:{slot:s},
    steps:[
      // The radius is the app's choice: well inside the line, clear of the boss's hitbox.
      {q:"The first Shared Tank Buster. Where do you stand?", z:{c:spot(0, s), r:4},
        a:byTank(s, {MT:["North of the boss, in front on the line.", "OT stands behind you: you share the hit."], OT:["North of the boss, behind MT on the line.", "You share the hit with MT."]}),
        reveal:[wallOfFire(CENTER, 0)], hits:[], party:partyBy(s, x => spot(0, x))},
      {q:"The second one turns 45 degrees clockwise. Where now?", z:{c:spot(1, s), r:4},
        a:byTank(s, {OT:["NE of the boss, in front on the line.", "MT stands behind you.", "Stay out of the first fire trail."], MT:["NE of the boss, behind OT on the line.", "Stay out of the first fire trail."]}),
        // The first line's fire trail goes off just after the second hit: it must miss you.
        reveal:[wallOfFire(CENTER, WALL_SECOND_FACING), wallTrail(CENTER, 0)], hits:[wallTrail(CENTER, 0)], party:partyBy(s, x => spot(1, x))},
      {q:"The second fire trail goes off on your line. Where do you go?", z:WALL_STEP_OFF, stand:spot(2, s),
        a:["Step out of the line, back to his front.", "Its fire trail goes off a few seconds after the hit."],
        reveal:[wallTrail(CENTER, WALL_SECOND_FACING)], hits:[wallTrail(CENTER, WALL_SECOND_FACING)], party:partyBy(s, x => x === other ? spot(2, x) : restSpot(x, BOSS, REACH))}],
    rule:["First hit north: MT in front, OT behind.", "Second hit 45 degrees clockwise: OT in front, MT behind.", "Then step off the line before its fire trail."]};
}

/** Great Wall of Fire for a player who is not a tank: nothing to answer, so the full fight only
    moves the party with it (Fight.crowd). The tanks take the line busters at their spots, and the
    rest of the party stays in the rest formation. */
export function wallOfFireCrowd(s: SlotName): Scene {
  const tanks = wallOfFireScene("MT");
  return {...tanks, party:{slot:s}, steps:tanks.steps.map((st, j) => ({...st, party:partyBy(s, x => isTank(x) ? WALL_TANKS[j][x] : restSpot(x, BOSS, REACH))}))};
}

/** After the second Great Wall of Fire: anywhere in max melee out of its line, which runs from
    the boss toward NE and leaves a fire trail (half its width each side of the line). */
const WALL_STEP_OFF: Zone = (() => {
  const half = bossmod("WallExplosion").width * 2.5 / 2, off = (deg: number): number => ((deg - WALL_SECOND_FACING + 540) % 360) - 180;
  const part = (deg: number): Stretch | null => {
    const a = off(deg) * DEG, lo = Math.abs(off(deg)) >= 90 ? HITBOX : Math.max(HITBOX, half / Math.abs(Math.sin(a)) + 0.01);
    return lo < MELEE_R ? [lo, MELEE_R] : null;
  };
  const fn = (p: Point): boolean => { const r = dist(p, CENTER), f = part(angOf([p[0] - 50, p[1] - 50])); return f !== null && r >= f[0] && r <= f[1]; };
  const degs = Array.from({length:361}, (_x, d) => d), from = degs.find(d => !part(d)) ?? 0;
  return {fn, label:polar(315, 17), show:rayArea(CENTER, degs.map(d => d + from), part)};
})();
/** Where a tank takes the first Line Stack: under the boss, in front of the NW line, farther out
    than the melee who bait the meteors (wtfdig: "Stand in front of NW line stack"; decisions). How
    far out and how wide it is, is the app's choice: from just past the melee's bait area to just
    inside the hitbox, 4 units each side of the line. */
const FIRST_STACK_FRONT: Zone = (() => {
  const u = unit(polar(315, 1, [0, 0])), n: Point = [-u[1], u[0]], lo = MELEE_BAIT_R + 1, hi = Math.sqrt(HITBOX * HITBOX - 16), W = 4;
  const at = (k: number, off: number): Point => addVec(addVec(CENTER, u, k), n, off);
  return {fn:(p: Point) => { const v: Point = [p[0] - 50, p[1] - 50], k = v[0] * u[0] + v[1] * u[1], off = v[0] * n[0] + v[1] * n[1]; return k >= lo && k <= hi && Math.abs(off) <= W; },
    label:polar(315, (lo + hi) / 2), show:[{poly:[at(lo, -W), at(hi, -W), at(hi, W), at(lo, W)]}]};
})();
/* Meteorain's first set, for a tank: the melee bait the meteors, and you and the other tank stand
   in front of the NW Line Stack, so you take its biggest hit (a wild charge). */
function tankFirstStack(s: SlotName): Scene {
  const other = otherTank(s);
  return {setup:["The melee bait the first two meteors.", "The first Line Stack goes off NW.", "It is a Wild Charge: the first in line takes the most damage."], ordered:true,
    boss:BOSS, overlays:[], headMark:meteorBaiters("M1", "M2", METEOR_ROCKS.ne),
    party:{slot:s, start:{M1:METEOR_ROCKS.ne, M2:METEOR_ROCKS.sw}},
    steps:[{q:"Where do you stand for the first Line Stack?", z:FIRST_STACK_FRONT, stand:byTank(s, FIRST_STACK_TANKS),
      a:["NW, under the boss, in front of the Line Stack.", "Farther out than the melee who bait the meteors."],
      party:partyBy(s, x => x === other ? byTank(other, FIRST_STACK_TANKS) : x === "M1" ? METEOR_ROCKS.ne : x === "M2" ? METEOR_ROCKS.sw : stackedAt(x, FIRST_STACK)),
      // You take the Line Stack in front; the meteors land NE and SW and must miss you.
      reveal:[lineThrough(315), meteorHit(METEOR_ROCKS.ne), meteorHit(METEOR_ROCKS.sw)], hits:[meteorHit(METEOR_ROCKS.ne), meteorHit(METEOR_ROCKS.sw)]}],
    rule:["Tanks: in front of the first Line Stack.", "Then MT takes the northern tether, OT the southern one."]};
}

/** How far each side of a tether's line a tank may stand, and how far from its rock: the app's choice. */
const TETHER_HALF = 3, TETHER_ROCK_GAP = 5;
/** Where a tank takes a Meteorain tether: anywhere on its line from the portal to the rock (the
    owner, 2026-11-29), TETHER_HALF each side, clear of the rock and of what goes off (`away`). The
    longest clear stretch of the line counts. `best` is the spot to show when it is in it. */
function tetherLine(portal: Point, rockAt: Point, best: Point, away: readonly Overlay[]): Zone {
  const d: Point = [rockAt[0] - portal[0], rockAt[1] - portal[1]], len = Math.hypot(d[0], d[1]), u = unit(d), n: Point = [-u[1], u[0]];
  const at = (k: number, off: number): Point => addVec(addVec(portal, u, k), n, off);
  const clearAt = (p: Point): boolean => inArena(p) && away.every(a => !attackHits(a, p));
  const ok = (k: number): boolean => [-TETHER_HALF, -TETHER_HALF / 2, 0, TETHER_HALF / 2, TETHER_HALF].every(o => clearAt(at(k, o)));
  let lo = 0, hi = -1, start = -1;
  for (let k = 0; k <= len - TETHER_ROCK_GAP + 1e-9; k += 0.5) {
    if (ok(k)) { if (start < 0) start = k; if (k - start > hi - lo) { lo = start; hi = k; } } else start = -1;
  }
  if (hi < lo) throw new Error("no clear stretch on the tether");
  const fn = (p: Point): boolean => { const v: Point = [p[0] - portal[0], p[1] - portal[1]], k = v[0] * u[0] + v[1] * u[1], off = v[0] * n[0] + v[1] * n[1];
    // A little slack at the ends, so the shown spot at an end counts after rounding.
    return k >= lo - 1e-6 && k <= hi + 1e-6 && Math.abs(off) <= TETHER_HALF + 1e-6 && clearAt(p); };
  // On the half-unit steps the stretch was checked at, so the shown spot is surely clear.
  const k0 = Math.min(hi, Math.max(lo, Math.round(((best[0] - portal[0]) * u[0] + (best[1] - portal[1]) * u[1]) * 2) / 2));
  return {fn, label:at(k0, 0), show:[{poly:[at(lo, -TETHER_HALF), at(hi, -TETHER_HALF), at(hi, TETHER_HALF), at(lo, TETHER_HALF)]}]};
}
/* A tank's Meteorain tether: MT takes the tether to the northern rock, OT the southern one
   (Hector's video, 10:12; wtfdig). Set 2: NE and SW, while the healers bait and the rest stack NE.
   Set 3: NW and SW, while the ranged bait and the rest stack NW. Set 4: NE and the SW row's end,
   while the rest stack NE. Its hit does not cleave (Foregone Fatality, single-target). */
function tankTetherScene(s: SlotName, set: 2 | 3 | 4, given?: ReturnType<typeof fatality>): Scene {
  const rocks = {2:[METEOR_ROCKS.ne, METEOR_ROCKS.sw], 3:[METEOR_ROCKS.nw, METEOR_ROCKS.sw2], 4:[METEOR_ROCKS.ne2, METEOR_ROCKS.sw3]}[set];
  const tethers = given ?? fatality(rocks[0], rocks[1]), other = otherTank(s), mine = byTank(s, tethers.lines), north = s === "MT";
  const stackDeg = set === 3 ? 315 : 45;
  // What goes off as the tethers hit, or soon after while you are still there: the Line Stack, the
  // meteors baited this set, and the rock this set's Line Stack breaks, which explodes (Explosion).
  const drops: Point[] = set === 2 ? [METEOR_ROCKS.nw, METEOR_ROCKS.sw2] : set === 3 ? [METEOR_ROCKS.sw3, METEOR_ROCKS.ne2] : [];
  // Each set, the rock the last set broke explodes while you stand on your tether (3 seconds after
  // the next tethers come), and this set's broken rock explodes once your tether hit: stay out of both.
  const broken: Point[] = set === 2 ? [METEOR_ROCKS.ne] : set === 3 ? [METEOR_ROCKS.ne, METEOR_ROCKS.nw] : [METEOR_ROCKS.nw, METEOR_ROCKS.ne2];
  const away = [lineThrough(stackDeg), ...drops.map(meteorHit), ...broken.map(rockExplosion)];
  const onFloor: Point[] = set === 2 ? [METEOR_ROCKS.ne, METEOR_ROCKS.sw] : set === 3 ? [METEOR_ROCKS.nw, METEOR_ROCKS.sw, METEOR_ROCKS.sw2] : [METEOR_ROCKS.ne2, METEOR_ROCKS.sw, METEOR_ROCKS.sw2, METEOR_ROCKS.sw3];
  // The portals, the other tank's tether to them, and yours to its rock until you take it. All go
  // once the tethers hit (Foregone Fatality), when your step is due.
  const portals = (["MT", "OT"] as const).map((l): Overlay => { const p = tethers.lines[l].portal; return {t:"portal", x:p[0], y:p[1], vert:Math.abs(p[0] - 50) < 1, until:0}; });
  const otherLine = tethers.lines[other], otherSpot = tethers.tanks[other];
  const where = (x: SlotName): PartySpot => x === other ? otherSpot
    : set === 2 && partyOf(x).role === "Healer" ? (x === "H1" ? METEOR_ROCKS.nw : METEOR_ROCKS.sw2)
    : set === 3 && x === "R1" ? METEOR_ROCKS.sw3 : set === 3 && x === "R2" ? METEOR_ROCKS.ne2
    : stackedAt(x, stackBehind(stackDeg));
  return {setup:["Two portals tether the two newest rocks.", "MT takes the tether to the northern rock, OT the southern one.", "The hits do not cleave."],
    boss:BOSS, overlays:[...onFloor.map(rock), ...portals], party:{slot:s},
    steps:[{q:"Take your tether. Where do you stand?", z:tetherLine(mine.portal, mine.rock, byTank(s, tethers.tanks), away),
      // Both tethers run to their rocks until you answer: the other tank's spot on theirs gives yours away.
      cue:[{t:"tether", x:mine.portal[0], y:mine.portal[1], x2:mine.rock[0], y2:mine.rock[1], fixed:true, until:0}, {t:"tether", x:otherLine.portal[0], y:otherLine.portal[1], x2:otherLine.rock[0], y2:otherLine.rock[1], fixed:true, until:0}],
      a:[north ? "On the tether to the northern rock." : "On the tether to the southern rock.", "Anywhere on its line, clear of the Line Stack.", "Stay out of the rock that will explode."],
      party:partyBy(s, where), reveal:away, hits:away}],
    rule:["Tethers: MT the northern rock, OT the southern one.", "Stand on its line, clear of the rock and the Line Stack."]};
}

/* Ecliptic Stampede for a tank (wtfdig; decisions): under the boss with the melee while two
   healers or ranged get the puddle markers, then the first tank tower clockwise from A (MT) or
   counterclockwise (OT), then a tether: the wall opposite your portal, then clockwise to the
   corner. Which towers are the tank towers, who is marked, the proximity AoEs and your portal are
   random. */
export function tankEclScene(s: SlotName, corner: EclCorner, meteors: EclMeteors): Scene & {ecl: EclPlan} {
  const TANK_PAIRS = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]] as const;
  const tanks: readonly number[] = TANK_PAIRS[Math.floor(random() * TANK_PAIRS.length)];
  const marked = shuffle([...BAITERS]).slice(0, 2) as [EclBaiter, EclBaiter];
  const plan = eclPlan(s, marked, meteors, corner), soakers = eclSoakers(plan, tanks);
  const cw = s === "MT", tankSpots = ECL_CORNERS.filter((_c, i) => tanks.includes(i)), mine = tankSpots[cw ? 0 : 1], tower = ECL_TOWER_AT[mine];
  const towers = ECL_CORNERS.map((c, i): Overlay => tanks.includes(i) ? soloTower(ECL_TOWER_AT[c]) : pairTower(ECL_TOWER_AT[c]));
  const isMarked = (x: SlotName): boolean => x === plan.north || x === plan.south;
  const onWall = (x: SlotName, i: number): Point => wallSpots(x === plan.north ? "north" : "south", meteors)[i];
  const towerSpots = ECL_CORNERS.map(c => ECL_TOWER_AT[c]), hitsOf = towerHits(towerSpots, tanks);
  const wall = PORTAL_FOR[corner], portal = ECL_PORTAL[wall], stand = CORNER_STAND[corner];
  return {setup:["Tanks and melee stack under the boss.", "Healers and ranged stay out to bait the markers.",
      "Then soak your tank tower alone.", "Its tether goes to you: stretch it to a corner."],
    boss:BOSS, overlays:[], party:{slot:s, start:Object.fromEntries(BAITERS.map(w => [w, ECL_START[w]]))}, ecl:plan,
    // Your tether shows from the tether step (index 3) and follows you, as for a healer or ranged.
    tether:{portal, you:{t:"mark", x:tower[0], y:tower[1], l:s, r:"T"}, from:3, fixed:true},
    steps:[
      {q:"Ecliptic Stampede starts. Where do you stand?", z:{c:CENTER, r:HITBOX},
        a:["Under the boss, with the melee.", "Tanks never get the puddle markers."],
        party:partyBy(s, x => partyOf(x).role === "Tank" || partyOf(x).role === "Melee" ? "you" : ECL_START[x as EclBaiter]),
        reveal:startMarkers(marked), hits:[]},
      {q:`${marked[0]} and ${marked[1]} are marked. Where do you stay while they drop their puddles?`, z:{c:CENTER, r:HITBOX}, cue:proximityDots(meteors),
        a:["Under the boss, with the melee.", "The marked players drop their puddles along the north and south walls."],
        party:partyBy(s, x => isMarked(x) ? onWall(x, 0) : "you")},
      {q:"Towers. Which one do you soak?", z:tankTowerZone(tower, meteors), stand:tower, cue:[...allPuddles(meteors), ...towers],
        party:partyBy(s, x => isMarked(x) ? onWall(x, 5) : soakers[x] ?? underBoss(x)),
        a:[`The ${mine.toUpperCase()} tank tower, alone: anywhere in it.`, cw ? "MT takes the first tank tower clockwise from A." : "OT takes the first tank tower counterclockwise from A."],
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
function tankFireTry(s: SlotName): [EclPlace, EclMeteors, EclPlan] {
  const corner = randomCorner(), meteors = ECL_METEORS[Math.floor(random() * ECL_METEORS.length)];
  return [corner, meteors, eclPlan(s, shuffle([...BAITERS]).slice(0, 2) as [EclBaiter, EclBaiter], meteors, corner)];
}

export const DRILLS: readonly Drill[] = [
  {id:"m-raw-axe", order:2, phase:P1, time:"0:18 or 2:36", title:"Raw Steel Trophy: Axe", kind:"spread",
    build:s=>partyOf(s).role === "Tank" ? tankRawAxe(s) : ({setup:["The boss pulls out an axe.", "The two tanks stack for a Shared Tank Buster.", "The other six players each get an AoE, so they spread."],
      boss:BOSS, overlays:heldWeapon("axe"),
      // The tanks stand together in front from the start: their spot gives nothing away.
      party:{slot:s, start:AXE_TANK_SPOTS},
      steps:[{q:"Click your spread spot.", z:axeSpread(s), a:bySlot(s, {H1:["SSW, far out."], H2:["SSE, far out."], M1:["SW, in max melee."], M2:["SE, in max melee."], R1:["WSW, at the west wall."], R2:["ESE, at the east wall."],
        // A tank plays tankRawAxe; these are the same lines.
        MT:["In front of the boss, stacked with OT."], OT:["In front of the boss, stacked with MT."]}), ...axeHits(s), party:axeParty(s)}],
      rule:RAW_STEEL_RULE})},
  {id:"m-raw-scythe", order:2.1, phase:P1, time:"0:18 or 2:36", title:"Raw Steel Trophy: Scythe", kind:"roleStack",
    build:s=>partyOf(s).role === "Tank" ? tankRawScythe(s) : ({setup:["The boss pulls out a scythe.", "He cleaves three times.", "One cone on each tank, and one cone the rest of the party shares.", "So the tanks spread, and the rest of the party stacks."],
      boss:BOSS, overlays:heldWeapon("scythe"),
      // The tanks stand on their cones from the start: their spots give nothing away.
      party:{slot:s, start:SCYTHE_TANK_SPOTS},
      // The party takes the shared cone (the third), so only the two tank cones must miss it.
      steps:[{q:"Click where the party stacks.", z:SCYTHE_STACK, a:["South, directly behind the boss, inside the shared cone."], reveal:SCYTHE_CLEAVES, hits:SCYTHE_CLEAVES.slice(0, 2), party:scytheParty(s)}],
      rule:["Scythe: three cleaves.", "The tanks spread to the front.", "The party stacks behind."]})},
  {id:"m-assault", order:3, random:true, follows:{pick:"set1"}, phase:P1, time:"0:48", title:"Assault Evolved: Three Weapons", kind:["stack", "protean", "lightPartyStack"],
    build:(s, _v, pick)=>assaultScene(buildAssault(s, orderFrom(pick)), s)},
  // One drill for the whole stretch: the weapons spawn at 1:13, Void Stardust runs, then the boss
  // takes the same three weapons. A separate drill for the weapons would show a different set.
  {id:"m-void", order:4, random:true, variants:["stack","spread"], follows:{variant:"void", pick:"set2"}, phase:P1, time:"1:13 to 1:45", title:"Void Stardust into the Second Weapons", kind:"puddles",
    build:(s, v, pick)=>voidIntoWeapons(s, v === "spread", buildAssault2(s, orderFrom(pick)), randomStackHealer(s))},
  // The boss stands where the second set left him. Its variant is how this one ends, the
  // opposite of the first Void Stardust, so it follows only the weapon order.
  {id:"m-void-2", order:6, random:true, variants:["stack","spread"], follows:{pick:"set2"}, phase:P1, time:"1:50 to 1:56", title:"Void Stardust (Second Time)", kind:"puddles",
    build:(s, v, pick)=>{ const A = buildAssault2(s, orderFrom(pick)); return voidAgain(s, v === "spread", A.states[A.states.length - 1], randomStackHealer(s)); }},
  {id:"m-dance", order:8.1, rotate:true, phase:P1, time:"2:31", title:"Dance of Domination: Pairs", kind:"pairStack",
    build:s=>({setup:["The seven hits are over. The lines are on the floor.", "Find the side with no outer line.", "That open side is new south."], ordered:true,
      boss:{x:50, y:50, f:null}, overlays:DANCE_LINES.map((l): Overlay => ({t:"lineaoe", ...l})), party:{slot:s},
      steps:[{q:"Click your pair spot.", z:dancePairZone(DANCE_PAIRS[danceSupport(s)]), party:danceParty(s),
        a:bySlot(s, {H1:["Relative SW, the outer spot, with R1."], H2:["Relative SE, the outer spot, with R2."],
          M1:["Relative west, the inner spot, with MT."], M2:["Relative east, the inner spot, with OT."],
          R1:["Relative SW, the outer spot, with H1."], R2:["Relative SE, the outer spot, with H2."],
          MT:["Relative west, the inner spot, with M1."], OT:["Relative east, the inner spot, with M2."]}),
        // The lines explode as the pairs land (Hurricane Explosion, 10 yalms wide), and the pair
        // shares its stack where it stands.
        reveal:DANCE_LINES.map(l => hurricaneLine([l.x, l.y], [l.x2, l.y2])), revealAt:p => [eyeOfTheHurricane(p)]}],
      rule:["Open side = new south.", ...byRole(s, {Healer:DANCE_SUPPORT_RULE, Melee:DANCE_MELEE_RULE, Ranged:DANCE_SUPPORT_RULE, Tank:DANCE_MELEE_RULE})]})},
  {id:"m-ultimate", order:11.5, random:true, follows:{pick:"ult"}, phase:P1, time:"3:05 to 3:40", title:"Ultimate Trophy Weapons: Six Weapons", kind:["stack", "protean", "lightPartyStack"],
    build:(s, _v, pick)=>ultimateScene(buildUltimate(s, pick ? pick === "cw" : undefined))},
  {id:"m-tornado", order:12, phase:P1, time:"3:46", title:"Ultimate Trophy Weapons: Tornadoes", kind:"bait",
    build:s=>({setup:["The sixth weapon resolved.", "Four tornadoes sit on the cardinals.", "Each one cones its two closest players."],
      boss:BOSS, overlays:TORNADO_BAITS.map(({tornado:[x, y]}): Overlay => ({t:"tornado", x, y})), party:{slot:s},
      steps:[{q:"Click your tornado bait spot.", party:partyBy(s, x => TORNADO_BAIT_OF[x]), z:tornadoBait(TORNADO_BAIT_OF[s], tornadoOf(s)),
        a:bySlot(s, {H1:["West tornado, on its north side."], H2:["East tornado, on its south side."], M1:["West tornado, on its south side."], M2:["South tornado, on its east side."],
          R1:["North tornado, on its west side."], R2:["East tornado, on its north side."],
          MT:["North tornado, on its east side."], OT:["South tornado, on its west side."]}),
        // You bait the cone of your own tornado; the other seven must miss you.
        reveal:GUST_CONES, hits:gustsBut(TORNADO_BAIT_OF[s])}],
      rule:["Face in from your tornado.", "Supports (tanks and healers) stand on the left, DPS on the right."]})},
  {id:"m-gwof", order:14, roles:["Tank"], phase:P2, time:"4:13 and 8:11", title:"Great Wall of Fire", kind:"sharedTankBuster",
    build:s=>wallOfFireScene(s)},
  {id:"m-orbital", order:15, random:true, phase:P2, time:"4:26 and 8:24", title:"Orbital Omen", kind:"sequence",
    build:s=>{ const O = buildOrbital(); return {
      setup:["The main tank points the boss north.",
        "Portals on the north and east edges fire lines across the arena.", "They fire in the order shown, 1 to 4.",
        "Fire and Fury cleaves his front and back just after the #1 lines.",
        "Hector's dodge: stay in max melee.", "Cross under the boss to the middle square the next lines miss."],
      // The whole party does the dodge together (Hector's video, 8:00: "everyone's going to go into the same quadrant").
      // The MT does the same dodge, and keeps the boss facing north (the owner, 2026-11-29; Hector's video, 8:15).
      boss:BOSS, overlays:O.overlays, steps:O.steps.map((st, i) => ({...st, party:partyBy(s, () => "you"),
        ...(i === 0 && s === "MT" ? {a:[...st.a, "Keep the boss facing north while you dodge."]} : {})})), party:{slot:s},
      rule:ORBITAL_RULE}; }},
  // Each of the first two sets is a meteor bait for one role and a Line Stack for the rest: the melee
  // bait the first and the healers the second, so both kinds show on each.
  {id:"m-meteor-1", order:16, phase:P2, time:"4:53 to 5:01", title:"Meteorain: First Set", kind:["bait", "wildCharge"],
    build:s=>{ const lineStack = (): Scene => ({setup:["The melee bait the first two meteors.", "They drop them in max melee, NE and SW.", "The first Line Stack goes off next."], ordered:true,
      boss:BOSS, overlays:[],
      // M1 and M2 carry their meteor markers until the meteors land (cactbot's "--Meteor Markers 1--").
      headMark:meteorBaiters("M1", "M2", METEOR_ROCKS.ne),
      // The melee stand on their meteors from the start (wtfdig). The tanks go in front once you
      // answer: their spot is a tank's answer.
      party:{slot:s, start:{M1:METEOR_ROCKS.ne, M2:METEOR_ROCKS.sw}},
      // The tanks take this first hit in front, at his hitbox, so the party stands past them, out of
      // the hitbox. The healers stay close: they bait the next meteors 3 seconds later.
      steps:[{q:"Where do you stand for the first Line Stack?", z:{c:polar(315, MELEE_R), r:7},
        party:partyBy(s, x => x === "MT" || x === "OT" ? FIRST_STACK_TANKS[x] : x === "M1" ? METEOR_ROCKS.ne : x === "M2" ? METEOR_ROCKS.sw : "you"), a:["NW, in the Line Stack, behind the tanks.", "The tanks stand in front for this first one."],
        reveal:[lineThrough(315), meteorHit(METEOR_ROCKS.ne), meteorHit(METEOR_ROCKS.sw)], hits:[]}],
      rule:METEOR_ORDER_RULE});
      return byRole(s, {Melee:() => meleeFirstMeteor(s), Healer:lineStack, Ranged:lineStack, Tank:() => tankFirstStack(s)})(); }},
  {id:"m-meteor-2", order:16.1, random:true, phase:P2, time:"5:03 to 5:11", title:"Meteorain: Second Set", kind:["bait", "wildCharge"],
    build:s=>byRole(s, {Melee:() => secondLineStack(s), Ranged:() => secondLineStack(s), Tank:() => tankTetherScene(s, 2), Healer:(): Scene => { const tethers = fatality(METEOR_ROCKS.ne, METEOR_ROCKS.sw);
      // The tanks still stand where they took the first Line Stack, and the melee by their rocks.
      return {setup:["Healers bait the second set of meteors.", "The markers go on the two players closest to the boss.", "Two rocks are already down in max melee: one NE and one SW."],
      boss:BOSS, overlays:[rock(METEOR_ROCKS.ne), rock(METEOR_ROCKS.sw)],
      party:{slot:s, start:{...FIRST_STACK_TANKS, M1:METEOR_ROCKS.ne, M2:METEOR_ROCKS.sw}},
      // Both healers carry a meteor marker from the markers until the drop: you, and the other
      // healer, who stands with you, then runs to their drop.
      headMark:{on:{t:"mark", x:50, y:50, l:s, r:"H"}, also:[otherHealer(s)], you:true, at:1, follow:true, marker:"meteor"},
      steps:[
        // The markers come at cactbot's "--Meteor Markers 2--": the healers must be the two closest
        // then (Hector's guide video, 9:43 to 9:59; wtfdig: "Bait meteor close").
        {q:"Healers bait the next meteors. Where do you go?", z:{c:CENTER, r:HITBOX},
          a:["Under the boss.", "Be one of the two closest players, so the marker goes to you."],
          // Both healers go in (Hector's video, 9:43). The melee and ranged get ready behind the NE
          // rock for the Line Stack; the tanks wait for the tethers.
          party:partyBy(s, x => x === "MT" || x === "OT" ? FIRST_STACK_TANKS[x] : partyOf(x).role === "Healer" ? "you" : NE_STACK_AT(x))},
        {q:"You have a meteor marker. Where do you drop it?",
        z:byHealer(s, {H1:H1_METEOR, H2:H2_METEOR}),
        a:byHealer(s, {H1:["NW, in max melee."], H2:["SW, in a row with the first SW rock.", "About halfway to the edge."]}),
        // The tank tethers to M1's and M2's rocks come just after the markers. The second Line
        // Stack goes off NE, through the party, just before the meteors land, so it shows only
        // once you answer: drawn early, it would give away where the Line Stacks go. The NE rock
        // it breaks explodes 3 seconds later, once you have dropped yours.
        cue:tethers.overlays,
        // The other healer drops theirs; MT takes the tether to the northern rock, OT the southern (Hector's video, 10:12).
        party:partyBy(s, x => x === "MT" || x === "OT" ? tethers.tanks[x] : partyOf(x).role === "Healer" ? otherHealerRock(s) : NE_STACK_AT(x)),
        revealAt:p => [meteorHit(p), rock(p)],
        reveal:[lineThrough(45), meteorHit(otherHealerRock(s)), rock(otherHealerRock(s)), rockExplosion(METEOR_ROCKS.ne)],
        hits:[lineThrough(45), meteorHit(otherHealerRock(s))]}],
      rule:[...byHealer(s, {H1:["H1 drops NW, in max melee."],
          H2:["H2 drops SW, in a row with the first rock.", "That rock is in max melee.", "Two rocks too close together explode, so yours goes farther out."]}),
        "Icy Veins swaps H1 and H2 here, so do not mix guides."]}; }})()},
  {id:"m-meteor-3", order:16.2, random:true, phase:P2, time:"5:20", title:"Meteorain: Third Set", kind:["bait", "wildCharge"],
    build:s=>partyOf(s).role === "Ranged" ? rangedThirdMeteor(s) : partyOf(s).role === "Tank" ? tankTetherScene(s, 3) : (() => { const tethers = fatality(METEOR_ROCKS.nw, METEOR_ROCKS.sw2);
      return {setup:["The ranged bait the third set.", "Rocks: NW (from H1), and a row of two SW.", "Each stack breaks the rock in front of it."],
      boss:BOSS, overlays:[rock(METEOR_ROCKS.nw), rock(METEOR_ROCKS.sw), rock(METEOR_ROCKS.sw2), ...tethers.overlays],
      // R1 and R2 carry their meteor markers until the meteors land (cactbot's "--Meteor Markers 3--").
      headMark:meteorBaiters("R1", "R2", METEOR_ROCKS.sw3),
      // The tanks are on their tethers, and the ranged in close for the meteor markers (Hector's
      // video, 11:02). The others are still where the second set left them: the other healer by
      // their rock, the melee behind the NE rock.
      party:{slot:s, start:Object.fromEntries(Object.entries({...tethers.tanks, R1:stackedAt("R1", CENTER), R2:stackedAt("R2", CENTER),
        H1:METEOR_ROCKS.nw, H2:METEOR_ROCKS.sw2, M1:NE_STACK_AT("M1"), M2:NE_STACK_AT("M2")}).filter(([x]) => x !== s))},
      // The stack breaks the NW rock, which explodes 3 seconds later. The ranged's meteors land
      // SW and NE as it does.
      steps:[{q:"Where do you stand for this Line Stack?", z:{c:stackBehind(315),r:7}, a:["NW, behind the NW rock.", "Farther from the boss than the rock."],
        // R1 drops far SW, R2 NE in max melee (Hector's video, 11:15; wtfdig).
        party:partyBy(s, x => x === "MT" || x === "OT" ? tethers.tanks[x] : x === "R1" ? METEOR_ROCKS.sw3 : x === "R2" ? METEOR_ROCKS.ne2 : "you"),
        reveal:[lineThrough(315), rockExplosion(METEOR_ROCKS.nw), meteorHit(METEOR_ROCKS.sw3), meteorHit(METEOR_ROCKS.ne2)], hits:[]}],
      rule:LINE_STACK_RULE}; })()},
  {id:"m-meteor-4", order:16.3, random:true, phase:P2, time:"5:30 to 5:43", title:"Meteorain: Last Line Stack", kind:"wildCharge",
    build:s=>{ const tethers = fatality(METEOR_ROCKS.ne2, METEOR_ROCKS.sw3);
      // The tanks take the last tethers; the rest stack behind the NE rock. Then everybody hides
      // behind the SW row (Hector's video, 11:35 to 12:02).
      const hide = partyBy(s, () => "you");
      const scene: Scene = {setup:["The last stack has no meteor baits.", "Rocks: NE (from R2), and a row of three SW."],
      // The tethers hit at the third Foregone Fatality, before the first step is due: they and their
      // portals go once you answer it (BossMod turns ForegoneFatality off with that Line Stack).
      boss:BOSS, overlays:[rock(METEOR_ROCKS.ne2), rock(METEOR_ROCKS.sw), rock(METEOR_ROCKS.sw2), rock(METEOR_ROCKS.sw3), ...tethers.overlays.map(o => ({...o, until:0}))],
      // The ranged are on the rocks they dropped, the others where the third Line Stack was.
      party:{slot:s, start:{...partyBy(s, x => stackedAt(x, stackBehind(315))) as Record<SlotName, Point>, R1:METEOR_ROCKS.sw3, R2:METEOR_ROCKS.ne2, ...tethers.tanks}},
      steps:[
        // The broken NE rock explodes while you run SW.
        {q:"Where do you stand for the fourth Line Stack?", z:{c:stackBehind(45),r:7}, a:["Behind the NE rock, to break it."],
          party:partyBy(s, x => x === "MT" || x === "OT" ? tethers.tanks[x] : "you"),
          reveal:[lineThrough(45), rockExplosion(METEOR_ROCKS.ne2)], hits:[]},
        // Three Shockwaves, one step each: each breaks the nearest rock of the SW row.
        {q:"Triple Tyrannhilation is next. Where do you hide?", z:TRIPLE_HIDE, a:["SW, behind the row of three rocks.", "Stay until the third hit."], reveal:tripleHit(1), party:hide},
        {q:"The first Shockwave broke the nearest rock. Where now?", z:TRIPLE_HIDE, a:["Stay behind the row of rocks.", "Each Shockwave breaks the nearest rock."], reveal:tripleHit(2), party:hide},
        {q:"Only the last rock is left. Where now?", z:TRIPLE_HIDE, a:["Stay behind the last rock.", "It blocks the third and last Shockwave."], reveal:tripleHit(3), party:hide}],
      rule:["After the fourth Line Stack: run SW.", "Hide behind the row of three rocks.", "Stay until the third hit."]};
      // A tank takes the last tether instead of the Line Stack, then hides with everyone.
      if (partyOf(s).role !== "Tank") return scene;
      const tank = tankTetherScene(s, 4, tethers);
      return {...scene, setup:tank.setup, overlays:tank.overlays, party:tank.party, steps:[tank.steps[0], ...scene.steps.slice(1)], rule:[...tank.rule, ...scene.rule]}; }},
  {id:"m-split-line", order:18, phase:P3, time:"6:02", title:"Arena Split: Lineup", kind:"knockback",
    build:s=>{ const home = homeSide(s), end = firstTower(s).end;
      // Your lineup pair: healer and melee, or tank and ranged (Hector No Buddies).
      const pair = bySlot<SlotName>(s, {H1:"M1", H2:"M2", M1:"H1", M2:"H2", R1:"MT", R2:"OT", MT:"R1", OT:"R2"});
      return {setup:["Flatliner knocks the party back from the middle.", "It splits the arena into two platforms."], ordered:true,
      split:true, splitAfter:0, boss:BOSS, overlays:[], party:{slot:s},
      steps:[
        // Light party 1 goes west and light party 2 east; your melee goes with you (Hector's video, 12:05).
        {q:"Flatliner is coming. Where do you stand?", z:flatlinerSpot(home, end), knock:{from:CENTER, dist:FLATLINER_KNOCKBACK}, revealAt:flatlinerThrow,
          party:partyBy(s, x => x === pair ? "you" : flatlinerSpotOf(x)),
          a:bySlot(s, {H1:FLATLINER_WEST, H2:FLATLINER_EAST, M1:FLATLINER_WEST, M2:FLATLINER_EAST, R1:FLATLINER_NW, R2:FLATLINER_NE, MT:FLATLINER_NW, OT:FLATLINER_NE})},
        {q:"Click your lineup spot.", z:lineupZone(home, end), party:partyBy(s, x => x === pair ? "you" : lineupSpot(x)),
          a:bySlot(s, {H1:LINEUP_WEST, H2:LINEUP_EAST, M1:LINEUP_WEST, M2:LINEUP_EAST, R1:LINEUP_NW, R2:LINEUP_NE, MT:LINEUP_NW, OT:LINEUP_NE})}],
      rule:["Before Flatliner: stand close to the boss, on your side.", "Light party 1 west, light party 2 east.", "Tanks and ranged north, healers and melee south."]}; }},
  {id:"m-split-tower", order:19, phase:P3, time:"6:29", title:"Arena Split: First Towers", kind:"towerKnockback", soak:SPLIT_SOAK,
    variants:["tether", "marker"], random:true,
    // A tether's portal is on either side, so the tether may need the knockback across or not.
    build:(s, v)=>{ const t = v === "tether", {you1, plans} = randomSplit(s, t), home = homeSide(s);
      // Your portal: on your side to send you across, across to keep you on your platform.
      return firstTowersScene(s, t ? {portal:towerPortal(home, firstTowerEnd(s), you1.side === home ? otherSide(home) : home)} : null, plans); }},
  // A round of tethers and markers: a tether ends on either platform, across from its portal.
  {id:"m-split-fire", order:19.1, variants:["tether", "marker"], random:true, phase:P3, time:"6:35", title:"Arena Split: Fire Breath", kind:["bait", "chains"],
    build:(s, v)=>{ const tether = v === "tether";
      const {you1, plans} = randomSplit(s, tether);
      return splitRound(s, {tether, side:you1.side, end:you1.end, covered:randomHalf(), endsSide:randomEndsSide(), plan:plans.r1, lineEnd:randomEnd(), pair:roundPair(s, plans)}); }},
  // The second towers: you start in the quadrant where the first round ended, on either platform.
  {id:"m-split-towers2", order:19.2, variants:["tether", "marker"], random:true, phase:P3, time:"7:01", title:"Arena Split: Second Towers", kind:"towerKnockback", soak:SPLIT_SOAK,
    build:(s, v)=>{ const t2 = v === "tether", {you1, you2, plans} = randomSplit(s, !t2), {side, end} = you1;
      return splitTowers(s, side, end, t2 ? {portal:towerPortal(side, end, you2.side !== side ? side : otherSide(side))} : null, plans); }},
  {id:"m-massive", order:20, phase:P3, time:"7:25", title:"Massive Meteor", kind:"platformStack", random:true,
    build:s=>{ const {you2, plans} = randomSplit(s); return massiveScene(s, you2.side, randomStackWearer(s, plans.r2), plans.r2); }},
  {id:"m-avalanche", order:21, random:true, phase:P3, time:"7:39", title:"Arcadion Avalanche", kind:"towerKnockback", soak:SPLIT_SOAK,
    // Your platform is random, as it is after the two rounds of tethers. It is drawn last, so the
    // codes from before keep their tower end, facing and turn.
    build:s=>{ const face = randomSide(), swing = randomEnd(), {you2, plans} = randomSplit(s); return avalancheScene(s, you2.side, you2.end, face, swing, plans.r2); }},
  // The variants are your puddles' wall. With no puddles, it is the next drill.
  {id:"m-ecl-start", order:26, variants:["south", "north"], roles:["Healer", "Ranged"], phase:P4, time:"8:54 to 9:27", title:"Ecliptic Stampede: Puddles", kind:"puddles",
    // With no variant (a Learn picture), the example start: proximity AoEs NW and SE, marked with R2
    // (with R1 when you are R2).
    build:(s, v)=>{ const b = eclBaiter(s); return eclipticScene(b, v === "north" || v === "south" ? randomStart(b, v) : {meteors:"nw-se", partner:b === "R2" ? "R1" : "R2"}); }},
  // Not marked: the towers, then your tether to a random corner.
  {id:"m-ecl-towers", order:26.2, random:true, phase:P4, time:"8:54 to 9:27", title:"Ecliptic Stampede: Towers and Tether", kind:"tower", soak:2,
    build:s=>{ const baiter = () => { const b = eclBaiter(s); return eclipticFreeScene(b, randomCorner(), randomStart(b, "none").meteors); };
      return byRole(s, {Melee:() => meleeEclScene(s), Healer:baiter, Ranged:baiter, Tank:() => tankEclScene(s, randomCorner(), ECL_METEORS[Math.floor(random() * ECL_METEORS.length)])})(); }},
  {id:"m-ecl-two", order:26.5, variants:["north", "south", "none"], follows:{variant:"wall"}, phase:P4, time:"9:31", title:"Ecliptic Stampede: Two-way Fireball", kind:"lineStack",
    build:(s, v)=>{ const baiter = () => eclTwoWayScene(...eclFireTry(eclBaiter(s), v));
      return byRole(s, {Melee:() => meleeTwoWayScene(s), Healer:baiter, Ranged:baiter, Tank:() => eclTwoWayScene(...tankFireTry(s))})(); }},
  {id:"m-ecl-four", order:26.6, variants:["north", "south", "none"], follows:{variant:"wall"}, phase:P4, time:"9:31", title:"Ecliptic Stampede: Four-way Fireball", kind:"pairStack",
    build:(s, v)=>{ const baiter = () => eclFourWayScene(...eclFireTry(eclBaiter(s), v));
      return byRole(s, {Melee:() => meleeFourWayScene(s), Healer:baiter, Ranged:baiter, Tank:() => eclFourWayScene(...tankFireTry(s))})(); }},
  {id:"m-hb", order:28, variants:["party", "tanks"], follows:{variant:"kick"}, phase:P4, time:"9:53 to 10:47", title:"Heartbreak Kick", kind:"tower", soak:8,
    build:(s, v)=>kickScene(s, v === "tanks" ? "tanks" : "party")}
];
