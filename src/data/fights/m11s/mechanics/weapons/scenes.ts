// The boss's weapons: the jump sets with their steps, the Assault Evolved and Ultimate Trophy
// Weapons scenes, the held weapon, the cleaves and gusts, and Raw Steel Trophy for a tank.

import { addVec, angOf, CENTER, dist, inArena, leftOf, polar, unit } from "../../../../../lib/geometry";
import { genericAOEs } from "../../../../../lib/mechanics/genericAOEs";
import type { StepPart } from "../../../../../lib/mechanics/part";
import { spread, stack } from "../../../../../lib/mechanics/stackSpread";
import { isTank, otherTank, partyBy, ROLE_NAMES } from "../../../../../lib/party";
import { stackSpot } from "../../../../../lib/partyRoute";
import { random, shuffle } from "../../../../../lib/random";
import { byJobType, byLp, byRole, byTank } from "../../../../../lib/roles";
import type { Boss, Drill, Lines, Overlay, PartySpots, Point, Role, Scene, Spread, Step, Zone } from "../../../../../types";
import {
  ATTACK,
  AXE_SPREAD_R,
  gust,
  rawSteelBuster,
  rawSteelImpact,
  SCYTHE_SAFE,
  SWORD_HALF,
  safeRing,
  scytheProteans,
  sharedCone,
  swordLine,
  swordPocket,
  TORNADO_R,
  tankCone,
} from "../../attacks";
import { AXE_JUMP_RULE, FIRST_WEAPON_RULE, RAW_STEEL_RULE, SCYTHE_RULE, TORNADO_RULE } from "../../rules";
import { bossmod } from "../../sources";
import { asLine, axeSpreadOf } from "../../spots";
import { BOSS } from "../shared";
import {
  AXE_SPOT_REACH,
  AXE_SPREAD_SPOTS,
  AXE_STACK_REACH,
  AXE_TANK_SPOTS,
  AXE_TANKS,
  assaultWeapons,
  atAngle,
  CLOCK,
  faceApproach,
  type JumpSet,
  type JumpWeapon,
  type JumpWeaponType,
  SCYTHE_CLOCK_R,
  SCYTHE_STACK_AT,
  SCYTHE_TANK_SPOTS,
  scytheParty,
  TORNADO_BAIT_OF,
  TORNADO_BAITS,
  tornadoNear,
  tornadoOf,
  WEAPON_TYPES,
  weaponParty,
} from "./plan";
import { SCYTHE_REACH, SCYTHE_STACK, scytheSpot, tornadoBait } from "./zones";

const ORDINALS = ["First", "Second", "Third", "Fourth", "Fifth", "Sixth"];
// TS note: `as const` makes the array read-only and keeps each entry as its exact text type.
/** A weapon spot's direction as the text says it: a cardinal as a word, an intercardinal short. */
export const WHERE = ["north", "NE", "east", "SE", "south", "SW", "west", "NW"] as const;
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

/** What one weapon's step asks: its zone, its answer, what it shows on the click, the attacks
    that must miss you, the spot to stand on when the zone has one, and where the others go when
    a builder places them. */
interface WeaponStep {
  zone: Zone;
  answer: Lines;
  reveal: Overlay[];
  hits: Overlay[];
  stand?: Point;
  party?: PartySpots;
  revealOnSpot?: Step["revealOnSpot"];
}

/** The library's parts of the weapon steps, by what each one is built from. A builder's zone
    costs some milliseconds and the tests build the jump sets many times, but the weapons stand
    on few places, so each part is built once. */
const PARTS = new Map<string, StepPart>();
function partOf(key: readonly unknown[], build: () => StepPart): StepPart {
  const k = JSON.stringify(key);
  let part = PARTS.get(k);
  if (!part) {
    part = build();
    PARTS.set(k, part);
  }
  return part;
}

/* Each weapon's step is two parts. The weapon's own attack around the boss (the axe's circle, the
   scythe's donut, the sword's cross) is the library's genericAOEs, with your spot: it draws the
   attack and fails at build if the spot stands in it. The attack on the players comes after it:
   the axe's Party Stack is the library's stack; the scythe's proteans and the sword's Light
   Party line stacks are still drawn here by hand. */

/** The axe at P: the party stacks in the middle, out of the axe's AoE. */
function axeStep(role: Role, P: Point, where: string): WeaponStep {
  const middle = addVec(P, unit([50 - P[0], 50 - P[1]]), 28);
  // The axe's hit around him: your zone is the ground around the stack spot that it misses.
  const aoe = partOf(["axe", P], () =>
    genericAOEs(ATTACK, { aoes: [{ shape: bossmod("AssaultEvolvedAxeAOE"), at: P }], spot: middle, reach: AXE_STACK_REACH }),
  );
  // The Party Stack (Heavy Weight) the party takes in the middle: its circle on you, and everyone
  // with you.
  const party = partOf(["axeStack", role, middle], () =>
    stack(ATTACK, { ability: bossmod("HeavyWeight"), role, stacks: [{ at: middle, players: ROLE_NAMES }] }),
  );
  return {
    zone: aoe.zone,
    answer: ["Axe, " + where + ": Party Stack in the middle.", "Stay outside the axe AoE."],
    reveal: [...aoe.reveal, ...party.reveal],
    hits: [...aoe.hits, ...party.hits],
    party: party.party,
    revealOnSpot: party.revealOnSpot,
  };
}

/** The scythe at P, its point facing `pointFacing` degrees: each player takes a clock spot close in. */
function scytheStep(role: Role, P: Point, pointFacing: number, where: string): WeaponStep {
  // Proteans: a cone on every player, so each player takes a clock spot close around him.
  // The point and the butt (H2 and H1) are two of the eight spots, opposite each other.
  // And a donut: only close to him is out of it, so the clock spots are close in. Its inner
  // edge shows as a green ring. Each player still takes their own protean cone there.
  const cones = scytheProteans(P, pointFacing);
  // Your own cone is the one on your clock spot: cone 0 is at the point (H2's spot, 90 on the
  // clock), and they go clockwise, so the butt (H1) is cone 4.
  const mine = ((CLOCK[role] - 90 + 360) % 360) / 45;
  // Your clock spot around him, close in: H1 at the butt end, H2 at the point end, as the
  // scythe is drawn; M1 behind him on the butt side, M2 on the point side; R1 in front of him on the
  // butt side, R2 on the point side (wtfdig).
  const spot = polar(pointFacing - 90 + CLOCK[role], SCYTHE_CLOCK_R, P);
  const aoe = partOf(["scythe", P, spot], () =>
    genericAOEs(ATTACK, { aoes: [{ shape: bossmod("AssaultEvolvedScytheAOE"), at: P }], spot, reach: SCYTHE_REACH }),
  );
  return {
    // The zone stays the fight's own: the next player's protean cone cuts it, not only the donut.
    zone: scytheSpot(P, spot),
    answer: [
      "Scythe, " +
        where +
        ": close in " +
        byRole(role, {
          H1: "at the butt (the handle end).",
          H2: "at the point (the blade end).",
          M1: "relative SW: between the butt and directly behind the boss.",
          M2: "relative SE: between the point and directly behind the boss.",
          R1: "relative NW, between the butt and his front.",
          R2: "relative NE, between the point and his front.",
          MT: "directly in front of the boss (relative north).",
          OT: "directly behind the boss (relative south).",
        }),
    ],
    reveal: [...aoe.reveal, safeRing(P, SCYTHE_SAFE), ...cones],
    hits: [...aoe.hits, ...cones.filter((_c, k) => k !== mine)],
  };
}

/** How far a sword pocket's stand spot is clear of each arm of the cross: 2 yalms (5 units), so
    in the moment you can see that you are safe. The app's choice. */
const SWORD_CLEAR = 5;
/** A sword pocket's stand spot, behind the boss at P (jumping along d) on the side sv. */
const pocketSpot = (P: Point, d: Point, sv: Point): Point =>
  addVec(addVec(P, d, -(SWORD_HALF + SWORD_CLEAR)), sv, SWORD_HALF + SWORD_CLEAR);

/** The sword at P, jumped to along d: your light party takes the pocket behind him on your side
    (sv, `own`), out of the tornadoes already on the `floor`. */
interface SwordStepOptions {
  P: Point;
  d: Point;
  sv: Point;
  own: string;
  where: string;
  floor: readonly Point[];
}

function swordStep(role: Role, { P, d, sv, own, where, floor }: SwordStepOptions): WeaponStep {
  const HW = SWORD_HALF;
  // Safe pocket: behind him (f < -HW) and on your side (sd > HW), outside both arms of the
  // cross. Anywhere in it inside the arena is correct, except in a tornado already on the
  // floor, and the drawn pocket is the same area.
  const inPocket = (p: Point): boolean => {
    const v: Point = [p[0] - P[0], p[1] - P[1]],
      f = v[0] * d[0] + v[1] * d[1],
      sd = v[0] * sv[0] + v[1] * sv[1];
    return inArena(p) && f < -HW && sd > HW;
  };
  const fn = (p: Point): boolean => inPocket(p) && floor.every((t) => dist(p, t) >= TORNADO_R);
  // A tornado in the pocket sits well inside it, far from both arms and the wall, so the
  // drawing cuts it out as a hole. A pocket holds one at most.
  const inside = floor.filter(inPocket);
  if (inside.length > 1) throw new Error("a sword pocket holds more than one tornado");
  const hole = inside.map((t) => Array.from({ length: 48 }, (_x, k) => polar(k * 7.5, TORNADO_R, t)))[0];
  const poly = swordPocket(P, d, sv);
  // Where to stand: on the pocket's diagonal, SWORD_CLEAR from each arm. That is about 25 units
  // (9.9 yalms) from him. The sword's stack is a line from him through you, so the melee can
  // stand closer in that line.
  const stand = pocketSpot(P, d, sv);
  // The Light Party line stack from him through the other healer, in the pocket on his other side.
  const other = pocketSpot(P, d, [-sv[0], -sv[1]]);
  // The cross through him. The pocket below is the fight's own zone: the cross leaves four
  // pockets, and the strat picks yours.
  const aoe = partOf(["sword", P, d, stand], () =>
    genericAOEs(ATTACK, { aoes: [{ shape: bossmod("AssaultEvolvedSwordAOE"), at: P, facing: angOf(d) }], spot: stand, reach: SWORD_CLEAR }),
  );
  return {
    zone: {
      fn,
      show: [hole ? { poly, hole } : { poly }],
      label: addVec(P, unit(addVec([-d[0], -d[1]], sv)), (HW + SWORD_CLEAR) * Math.SQRT2 + 4),
    },
    answer: [
      "Sword, " + where + ": the pocket behind him, on his " + own + ".",
      "It is on the side he jumped from.",
      "Stand a few steps in from its inner corner.",
      byRole(role, {
        H1: "Light party 1 stacks on you.",
        H2: "Light party 2 stacks on you.",
        M1: "Stack with H1: light party 1 stacks on H1.",
        M2: "Stack with H2: light party 2 stacks on H2.",
        R1: "Stack with H1: light party 1 stacks on H1.",
        R2: "Stack with H2: light party 2 stacks on H2.",
        MT: "Stack with H1: light party 1 stacks on H1.",
        OT: "Stack with H2: light party 2 stacks on H2.",
      }),
      // The Light Party Stack is a line from him through the healer, so a melee can stand closer
      // on it, in max melee, and keep hitting him.
      ...byJobType(role, { Healer: [], Melee: ["You can stand closer to him on that line, in max melee."], Ranged: [], Tank: [] }),
    ],
    // The cross, and a Light Party line stack from him through each healer: yours, and the
    // other healer's.
    reveal: [...aoe.reveal, swordLine(P, stand), swordLine(P, other)],
    hits: [...aoe.hits, swordLine(P, other)],
    stand,
  };
}

/* A jump set: the boss starts in the middle and jumps to each weapon in order.
   He faces the way he jumped, so relative north at each weapon = his travel direction. */
export function buildJumpSet(role: Role, W: JumpWeapon[]): JumpSet {
  const states: Boss[] = [{ x: CENTER[0], y: CENTER[1], f: W[0].a }];
  const dirs: Point[] = []; // dirs[i] = the direction of the jump into weapon i
  let prev: Point = CENTER;
  W.forEach((w) => {
    const d = unit([w.p[0] - prev[0], w.p[1] - prev[1]]);
    dirs.push(d);
    states.push({ x: w.p[0], y: w.p[1], f: angOf(d), d });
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
    const out = unit([w.p[0] - CENTER[0], w.p[1] - CENTER[1]]);
    const u: Point = w.type === "scythe" ? scytheAxis(w, i) : (w.axis ?? [-out[1], out[0]]);
    const at = weaponTagAt(w.p, u);
    const tag: Overlay = { t: "tag", spawn: i, x: at[0], y: at[1], text: w.type.toUpperCase() };
    if (w.type === "scythe") {
      const d: Point = [u[1], -u[0]];
      overlays.push({ t: "scythe", spawn: i, x: w.p[0], y: w.p[1], ux: u[0], uy: u[1], dx: d[0], dy: d[1], safe: SCYTHE_SAFE }, tag);
    } else {
      const turn = w.axis ? { ux: w.axis[0], uy: w.axis[1] } : {};
      overlays.push(tag, { t: w.type, spawn: i, x: w.p[0], y: w.p[1], ...turn });
    }
  });
  // Light party 1 takes the sword pocket on his left, light party 2 the one on his right (wtfdig).
  const HW = SWORD_HALF,
    side = byLp(role, 1, -1),
    own = side === 1 ? "left" : "right";
  // The tornado each weapon leaves, if any. It shows where the Tornadoes drill has it (the owner's
  // choice), so it does not move when the fight reaches the baits. Walking into one sends you
  // flying, so no later correct area takes in its voidzone (BossMod's Maelstrom).
  const tornadoAt = W.map((w) => (w.tornado ? tornadoNear(w.p) : null));
  /** The tornadoes on the floor once the first n weapons hit. */
  const tornadoesAfter = (n: number): Point[] => tornadoAt.slice(0, n).filter((t) => t !== null);
  const steps = W.map((w, i): Step => {
    const st = states[i + 1],
      P: Point = [st.x, st.y],
      d = dirs[i],
      L = leftOf(d),
      sv: Point = [L[0] * side, L[1] * side];
    const where = w.where || WHERE[Math.round(w.a / 45) % 8];
    const pointFacing = angOf(scytheAxis(w, i));
    const {
      zone: z,
      answer,
      reveal,
      hits,
      stand,
      party: placed,
      revealOnSpot,
    } = w.type === "axe"
      ? axeStep(role, P, where)
      : w.type === "scythe"
        ? scytheStep(role, P, pointFacing, where)
        : swordStep(role, { P, d, sv, own, where, floor: tornadoesAfter(i) });
    const tornado = tornadoAt[i];
    const leave: Overlay | null = tornado ? { t: "tornado", x: tornado[0], y: tornado[1] } : null;
    // The other light party's sword pocket, on his other side, out of the cross and the tornadoes.
    const floor = tornadoesAfter(i + 1);
    const otherPocket = (p: Point): boolean => {
      const v: Point = [p[0] - P[0], p[1] - P[1]];
      return (
        inArena(p) && v[0] * d[0] + v[1] * d[1] < -HW && -(v[0] * sv[0] + v[1] * sv[1]) > HW && floor.every((t) => dist(p, t) >= TORNADO_R)
      );
    };
    const party = placed ?? weaponParty(role, w.type, P, pointFacing - 90, pocketSpot(P, d, [-sv[0], -sv[1]]), otherPocket);
    return {
      question: ORDINALS[i] + " weapon: click where you go.",
      zone: z,
      answer,
      reveal,
      ...(revealOnSpot ? { revealOnSpot } : {}),
      leave,
      stand,
      party,
      hits,
    };
  });
  return { W, states, steps, overlays, role };
}

/* Assault Evolved: three weapons. The boss faces the first, then goes clockwise. The weapons face
   his jumps, as in the second set (cactbot reads both sets' order from their facing), but here
   the tell is the boss's facing.
   `order` forces the weapon types in the order he takes them (the fight pattern picks); without it,
   the order is random. */
export function buildAssault(role: Role, order?: JumpWeaponType[]): JumpSet {
  const set = buildJumpSet(role, faceApproach(assaultWeapons(order)));
  // The first weapon is the one he faces: the tanks' marks in front of him fade, so his arrow shows.
  set.steps[0].facing = true;
  return set;
}

/* Assault Evolved, second set (1:33, after Void Stardust). The boss does not face a weapon until
   his cast starts, but the weapons show the order (cactbot reads it from their facing): the one
   that faces the middle, square to the boss, goes first. Then clockwise. */
export function buildAssault2(role: Role, order?: JumpWeaponType[]): JumpSet {
  const W = faceApproach(assaultWeapons(order));
  // The weapons used to get a random turn and flip. Those random numbers are still drawn, so a
  // fight code made before this change builds the rest of the fight the same way.
  for (let i = 0; i < W.length; i++) {
    if (i) {
      random();
      random();
    }
    random();
  }
  const set = buildJumpSet(role, W);
  set.states[0].f = null;
  return set;
}

/* Ultimate Trophy Weapons: six weapons, resolved in spawn order.
   The first spawns south, slightly west (then clockwise) or slightly east (then counterclockwise).
   The second spawns northwest or northeast. The rest sit on cardinals.
   The first three are all different, and so are the last three. The last four leave tornadoes. */
export function buildUltimate(role: Role, forceCw?: boolean): JumpSet & { cw: boolean } {
  // The coin is always tossed, so a forced direction leaves the other random calls in place.
  const toss = random() < 0.5,
    cw = forceCw ?? toss;
  const angles = cw ? [200, 315, 90, 180, 270, 0] : [160, 45, 270, 180, 90, 0];
  const names = cw
    ? ["south, slightly west", "NW", "east", "south", "west", "north"]
    : ["south, slightly east", "NE", "west", "south", "east", "north"];
  const types = shuffle([...WEAPON_TYPES]).concat(shuffle([...WEAPON_TYPES]));
  const set = buildJumpSet(
    role,
    angles.map((a, i): JumpWeapon => ({ a, p: atAngle(a), type: types[i], where: names[i], tornado: i >= 2 })),
  );
  set.states[0].f = null; // no facing arrow, so the spawn order is the only clue
  return { ...set, cw };
}

/* The scenes around a jump set. Practice and the full fight both use them, so a
   fight can pass in a set built with the player's choices. */
export function assaultScene(A: JumpSet, role: Role): Scene {
  return {
    setup: [
      "Three weapons are on the floor. The boss is in the middle.",
      "He jumps first to the weapon the red arrow points at, then clockwise.",
      "Sword: watch where he jumps from.",
      "Scythe: the butt is the handle end, the point is the blade tip.",
      AXE_JUMP_RULE,
    ],
    overlays: A.overlays,
    bossByStep: (n) => A.states[Math.min(n, A.states.length - 1)],
    steps: A.steps,
    party: { role },
    rule: [
      ...FIRST_WEAPON_RULE,
      "Sword: the pocket on the side he jumped from, " + byLp(role, "on his left", "on his right") + ".",
      "Stand a few steps in from its inner corner.",
      "Scythe: " +
        byRole(role, {
          H1: "H1 at the butt",
          H2: "H2 at the point",
          M1: "M1 relative SW, between the butt and his back",
          M2: "M2 relative SE, between the point and his back",
          R1: "R1 relative NW, between the butt and his front",
          R2: "R2 relative NE, between the point and his front",
          MT: "MT directly in front of him",
          OT: "OT directly behind him",
        }) +
        ", close in.",
      AXE_JUMP_RULE,
    ],
  };
}
/** onClock: the full fight, where each weapon shows at its own spawn time. Practice shows three,
    then one more with each hit. */
export function ultimateScene(U: JumpSet, onClock = false): Scene {
  return {
    setup: [
      "The party is at 1 HP after Charybdistopia.",
      "Six weapons spawn one after another. The boss resolves them in spawn order.",
      ...(onClock ? [] : ["Three show now. Each hit brings in the next one."]),
      "Look Ahead: where does the first one spawn?",
      "South and slightly west = clockwise.",
      "South and slightly east = counterclockwise.",
    ],
    spawning: { play: true, ahead: 3 },
    overlays: U.overlays,
    bossByStep: (n) => U.states[Math.min(n, U.states.length - 1)],
    steps: U.steps,
    party: { role: U.role },
    rule: [
      "First weapon south: slightly west = clockwise, slightly east = counterclockwise.",
      "The second is NW or NE. Then the cardinals, ending north.",
      "Each weapon as in Assault Evolved.",
      AXE_JUMP_RULE,
    ],
  };
}
/** Where the name of the weapon the boss holds goes: under his dot, inside the open rear of his
    hitbox ring. The app's choice. */
export const HELD_TAG: Point = [50, 58.5];
/** The weapon the boss holds for Raw Steel Trophy: the same icon, at the same size, as the
    weapons on the floor, on top of his dot. The app's choice. */
export function heldWeapon(type: JumpWeaponType): Overlay[] {
  const x = BOSS.x,
    y = BOSS.y;
  // TS note: `t:type` is "axe" or "sword" here. TypeScript checks the object against both
  // matching members of the Overlay union, so one line covers both weapons.
  const icon: Overlay =
    type === "scythe" ? { t: "scythe", x, y, ux: 1, uy: 0, dx: 0, dy: -1, held: true } : { t: type, x, y, ux: 1, uy: 0, held: true };
  return [icon, { t: "tag", x: HELD_TAG[0], y: HELD_TAG[1], text: type.toUpperCase() }];
}
/** The six who are not tanks: the axe's spread puts a circle on each of them. */
const NOT_TANKS = ROLE_NAMES.filter((x) => !isTank(x));
/** The axe going off for one of the six who are not tanks: the library's spread, with a circle on
    each of the six on their spots and the tanks together in front. It makes your zone (near your
    spot, a spread away from everyone else), the circles, and where the others stand. The tanks'
    Shared Tank Buster is still drawn here by hand, first: it must miss you too. */
function axeSpreadStep(role: Role): StepPart {
  const part = partOf(["axeSpread", role], () =>
    spread(ATTACK, {
      ability: bossmod("RawSteelAxeImpact"),
      role,
      spots: { ...AXE_TANK_SPOTS, ...AXE_SPREAD_SPOTS },
      on: NOT_TANKS,
      reach: AXE_SPOT_REACH,
    }),
  );
  const buster = rawSteelBuster(AXE_TANKS);
  return { ...part, reveal: [buster, ...part.reveal], hits: [buster, ...part.hits] };
}
/** The axe's spread, for a tank's step: a circle on each of the six who are not tanks. The tanks
    stack, out of every circle. */
const AXE_SPREAD: Spread = { r: AXE_SPREAD_R, on: NOT_TANKS };
/* Raw Steel Trophy, scythe: three cleaves. A 90-degree cone on each tank (MT at 317 degrees, OT
   at 43), and a 45-degree cone behind him that the rest of the party shares. The party's spot is
   inside that shared cone, outside his hitbox. */
export const SCYTHE_CLEAVES: Overlay[] = [tankCone(CENTER, 317), tankCone(CENTER, 43), sharedCone(CENTER, 180)];
/** Powerful Gust: each tornado cones its two baits. */
export const GUST_CONES: Overlay[] = TORNADO_BAITS.flatMap(({ tornado, support, dps }) => [
  ...gust(tornado, support),
  ...gust(tornado, dps),
]);
/** The Powerful Gust cones on every bait spot but `bait`: the cones that must miss you there. */
const gustsBut = (bait: Point): Overlay[] =>
  TORNADO_BAITS.flatMap(({ tornado, support, dps }) => [support, dps].filter((p) => p !== bait).flatMap((p) => gust(tornado, p)));
/* Raw Steel Trophy's axe for a tank: you and the other tank stack in front of the boss for the
   Shared Tank Buster, while the other six spread (wtfdig: "Stack for TB"). */
function tankRawAxe(role: Role): Scene {
  const spreads = Object.values(AXE_SPREAD_SPOTS).map((p) => rawSteelImpact(p)),
    other = otherTank(role);
  return {
    setup: [
      "The boss pulls out an axe.",
      "The two tanks stack for a Shared Tank Buster.",
      "The other six players each get an AoE, so they spread.",
    ],
    boss: BOSS,
    overlays: heldWeapon("axe"),
    party: { role },
    steps: [
      {
        question: "Click where you stand.",
        zone: { c: AXE_TANKS, r: 5 },
        stand: byTank(role, AXE_TANK_SPOTS),
        answer: ["In front of the boss, stacked with " + other + ".", "You share the tank buster. The other six spread."],
        // You share the buster on purpose; the six spreads must miss you.
        reveal: [rawSteelBuster(AXE_TANKS), ...spreads],
        hits: spreads,
        party: { [other]: byTank(other, AXE_TANK_SPOTS), ...AXE_SPREAD_SPOTS },
        spread: AXE_SPREAD,
      },
    ],
    rule: RAW_STEEL_RULE,
  };
}
/* Raw Steel Trophy's scythe for a tank: a cone on each tank, MT NW and OT NE (wtfdig: "NW for split
   TB", "NE for split TB"), and the party stacks south. */
function tankRawScythe(role: Role): Scene {
  const mine = byTank(role, { MT: 0, OT: 1 }),
    spot = byTank(role, SCYTHE_TANK_SPOTS),
    other = otherTank(role);
  return {
    setup: [
      "The boss pulls out a scythe.",
      "He cleaves three times.",
      "One cone on each tank, and one cone the rest of the party shares.",
      "So the tanks spread, and the rest of the party stacks.",
    ],
    boss: BOSS,
    overlays: heldWeapon("scythe"),
    party: { role },
    // The radius is the app's choice: the circle takes in wtfdig's spot and stays clear of the other
    // tank's cone and the party's.
    steps: [
      {
        question: "Click where you stand.",
        zone: { c: spot, r: 8 },
        answer: [
          byTank(role, {
            MT: "NW, in front of the boss, for your own tank cone.",
            OT: "NE, in front of the boss, for your own tank cone.",
          }),
          `${other} takes the other cone. The party stacks south.`,
        ],
        reveal: SCYTHE_CLEAVES,
        hits: SCYTHE_CLEAVES.filter((_c, i) => i !== mine),
        party: partyBy(role, (x) => (x === other ? byTank(other, SCYTHE_TANK_SPOTS) : stackSpot(x, SCYTHE_STACK_AT))),
      },
    ],
    rule: SCYTHE_RULE,
  };
}

/** Practice's Raw Steel Trophy: Axe (m-raw-axe). */
// TS note: Drill["build"] is the type of the build field of a Drill: the function a drill calls
// to build its scene. The function below gets that type, so it checks like an inline build.
export const rawAxeDrill: Drill["build"] = (role) =>
  isTank(role)
    ? tankRawAxe(role)
    : {
        setup: [
          "The boss pulls out an axe.",
          "The two tanks stack for a Shared Tank Buster.",
          "The other six players each get an AoE, so they spread.",
        ],
        boss: BOSS,
        overlays: heldWeapon("axe"),
        // The tanks stand together in front from the start: their spot gives nothing away.
        party: { role, start: AXE_TANK_SPOTS },
        steps: [
          {
            question: "Click your spread spot.",
            answer: [asLine(axeSpreadOf(role))],
            ...axeSpreadStep(role),
          },
        ],
        rule: RAW_STEEL_RULE,
      };
/** Practice's Raw Steel Trophy: Scythe (m-raw-scythe). */
export const rawScytheDrill: Drill["build"] = (role) =>
  isTank(role)
    ? tankRawScythe(role)
    : {
        setup: [
          "The boss pulls out a scythe.",
          "He cleaves three times.",
          "One cone on each tank, and one cone the rest of the party shares.",
          "So the tanks spread, and the rest of the party stacks.",
        ],
        boss: BOSS,
        overlays: heldWeapon("scythe"),
        // The tanks stand on their cones from the start: their spots give nothing away.
        party: { role, start: SCYTHE_TANK_SPOTS },
        // The party takes the shared cone (the third), so only the two tank cones must miss it.
        steps: [
          {
            question: "Click where the party stacks.",
            zone: SCYTHE_STACK,
            answer: ["South, directly behind the boss, inside the shared cone."],
            reveal: SCYTHE_CLEAVES,
            hits: SCYTHE_CLEAVES.slice(0, 2),
            party: scytheParty(role),
          },
        ],
        rule: SCYTHE_RULE,
      };
/** Practice's Assault Evolved: Three Weapons (m-assault). */
export const assaultDrill: Drill["build"] = (role) => assaultScene(buildAssault(role), role);
/** Practice's Ultimate Trophy Weapons: Six Weapons (m-ultimate). */
export const ultimateDrill: Drill["build"] = (role) => ultimateScene(buildUltimate(role));
/** Practice's Ultimate Trophy Weapons: Tornadoes (m-tornado). */
export const tornadoDrill: Drill["build"] = (role) => ({
  setup: ["The sixth weapon resolved.", "Four tornadoes sit on the cardinals.", "Each one cones its two closest players."],
  boss: BOSS,
  overlays: TORNADO_BAITS.map(({ tornado: [x, y] }): Overlay => ({ t: "tornado", x, y })),
  party: { role },
  steps: [
    {
      question: "Click your tornado bait spot.",
      party: partyBy(role, (x) => TORNADO_BAIT_OF[x]),
      zone: tornadoBait(TORNADO_BAIT_OF[role], tornadoOf(role)),
      answer: byRole(role, {
        H1: ["West tornado, on its north side."],
        H2: ["East tornado, on its south side."],
        M1: ["West tornado, on its south side."],
        M2: ["South tornado, on its east side."],
        R1: ["North tornado, on its west side."],
        R2: ["East tornado, on its north side."],
        MT: ["North tornado, on its east side."],
        OT: ["South tornado, on its west side."],
      }),
      // You bait the cone of your own tornado; the other seven must miss you.
      reveal: GUST_CONES,
      hits: gustsBut(TORNADO_BAIT_OF[role]),
    },
  ],
  rule: TORNADO_RULE,
});
