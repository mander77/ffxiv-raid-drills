// Meteorain and Great Wall of Fire: the scenes, with their text and what they draw.

import { polar, round2, takeTetherEnd } from "../../../../../lib/geometry";
import { otherLightParty, partyOf } from "../../../../../lib/party";
import { stackedAt } from "../../../../../lib/partyRoute";
import { restSpot } from "../../../../../lib/rest";
import { byHealer, byRole } from "../../../../../lib/slots";
import type { Drill, Overlay, PartySpot, Point, Scene, SlotName } from "../../../../../types";
import {
  HITBOX,
  lineStack,
  MELEE_R,
  meteorHit,
  REACH,
  rockBlast,
  rockExplosion,
  shockwave,
  WALL_SECOND_FACING,
  wallOfFire,
  wallTrail,
} from "../../attacks";
import {
  LAST_TETHER_RULE,
  LINE_STACK_RULE,
  MELEE_METEOR_RULE,
  METEOR_ORDER_RULE,
  RANGED_METEOR_RULE,
  TRIPLE_RULE,
  WALL_INVULN_RULE,
  WALL_SHARED_RULE,
} from "../../rules";
import { cactbot } from "../../sources";
import { asLine, H2_METEOR_OUT, METEOR_DROP } from "../../spots";
import { BOSS, byTank, CENTER, otherTank, partyBy } from "../shared";
import { otherHealer } from "../void";
import {
  FIRST_STACK,
  FIRST_STACK_TANKS,
  fatality,
  firstSetEnds,
  isTank,
  LAST_TETHER_WAIT,
  MELEE_BAIT_R,
  METEOR_ROCKS,
  NE_STACK_AT,
  otherHealerRock,
  SW_ROW,
  secondSetEnds,
  stackBehind,
  TANK_CLEAR,
  thirdSetEnds,
  WALL_INVULN_TANKS,
  WALL_TANKS,
} from "./plan";
import {
  FIRST_STACK_FRONT,
  H1_METEOR,
  H2_METEOR,
  M1_METEOR,
  M2_METEOR,
  R1_METEOR,
  R2_METEOR,
  THIRD_BAIT,
  TRIPLE_HIDE,
  tetherLine,
  tetherSpot,
  WALL_STEP_OFF,
} from "./zones";

/** A rock on the arena. */
export const rock = ([x, y]: Point): Overlay => ({ t: "rock", x, y });
/** How many seconds from `from` (a step's hit) until cactbot's Explosion line `explosion`, as text. */
const fuse = (explosion: number, from: number): string => round2(cactbot("Explosion", explosion) - from).toFixed(1);
/** A rock a Line Stack broke: burning, with glowing cracks. It explodes a few seconds later, with a
    later step. */
export const burningRock = ([x, y]: Point): Overlay => ({ t: "rock", x, y, state: "burning" });
/** The answer line for a Line Stack that breaks a rock: how long until it explodes. */
const walkOut = (explosion: number, from: number): string => `It explodes ${fuse(explosion, from)} seconds later: walk out.`;
/** Shockwave n (from 1): it hits all but the shadow of the nearest rock still standing, then
    cracks that rock: it blocks no more hits. A rock cracked by the Shockwave before is gone, and so
    is the NE rock, which the fourth Line Stack broke and which exploded. */
export const tripleHit = (n: number): Overlay[] => [
  shockwave(CENTER, SW_ROW[n - 1]),
  { t: "rock", x: METEOR_ROCKS.ne2[0], y: METEOR_ROCKS.ne2[1], state: "gone" },
  ...SW_ROW.slice(0, n).map(([x, y], i): Overlay => ({ t: "rock", x, y, state: i === n - 1 ? "broken" : "gone" })),
];
/** The meteor markers on two DPS of the party, `a` and `b`, while the first step is asked: they
    go when the meteors land. `at` is where `a` drops theirs. */
export const meteorBaiters = (a: SlotName, b: SlotName, [x, y]: Point): Scene["headMark"] => ({
  on: { t: "mark", x, y, label: a, role: "D" },
  also: [b],
  you: false,
  marker: "meteor",
});
export const lineThrough = (deg: number): Overlay => lineStack(CENTER, stackBehind(deg));

/** The sets with tank tethers: 2 is the second set, 3 the third, 4 the last Line Stack. */
type TetherSet = 2 | 3 | 4;
/** Each set's tethers run to its two newest rocks: the northern one (the MT's), then the southern. */
const TETHER_ROCKS: Record<TetherSet, readonly [Point, Point]> = {
  2: [METEOR_ROCKS.ne, METEOR_ROCKS.sw],
  3: [METEOR_ROCKS.nw, METEOR_ROCKS.sw2],
  4: [METEOR_ROCKS.ne2, METEOR_ROCKS.sw3],
};
/** Where each set's Line Stack goes: through the rock in that direction. */
const STACK_DEG: Record<TetherSet, number> = { 2: 45, 3: 315, 4: 45 };
/** The meteors baited in each set, which land as its tethers hit. */
const SET_DROPS: Record<TetherSet, readonly Point[]> = {
  2: [METEOR_ROCKS.nw, METEOR_ROCKS.sw2],
  3: [METEOR_ROCKS.sw3, METEOR_ROCKS.ne2],
  4: [],
};
/** The rocks that explode while each set's tethers are up, or soon after: the one the set before
    broke, and the one this set's Line Stack breaks (Explosion). */
const SET_BLASTS: Record<TetherSet, readonly Point[]> = {
  2: [METEOR_ROCKS.ne],
  3: [METEOR_ROCKS.ne, METEOR_ROCKS.nw],
  4: [METEOR_ROCKS.nw, METEOR_ROCKS.ne2],
};
/** The other rocks on the floor while each set's tethers are up, which stay whole. */
const SET_ROCKS: Record<TetherSet, readonly Point[]> = {
  2: [METEOR_ROCKS.sw],
  3: [METEOR_ROCKS.sw, METEOR_ROCKS.sw2],
  4: [METEOR_ROCKS.sw, METEOR_ROCKS.sw2, METEOR_ROCKS.sw3],
};
/** How far a tank on a tether stays from a rock that stays whole: the app's choice. */
const ROCK_ROOM = 6;
/** What a tank on a set's tether keeps clear of: that set's Line Stack, where the party stacks;
    its meteors as they land; the rocks that explode, as far as they explode; the other rocks, by
    ROCK_ROOM; and the boss's hitbox, where the meteor baiters stand (TANK_CLEAR outside it). The
    app's choice (the owner, 2026-12-04: not next to the party or the rocks). Only the first three
    are attacks: the rest is room the tank gives. */
const tankKeepsClearOf = (set: TetherSet): Overlay[] => [
  lineThrough(STACK_DEG[set]),
  ...SET_DROPS[set].map(meteorHit),
  ...SET_BLASTS[set].map(rockExplosion),
  ...SET_ROCKS[set].map(([x, y]): Overlay => ({ t: "aoe", x, y, r: ROCK_ROOM })),
  { t: "aoe", x: CENTER[0], y: CENTER[1], r: HITBOX + TANK_CLEAR },
];
/** A set's Foregone Fatality tethers, on random cardinals: each tank in the middle of the clear
    stretch of its own tether (tetherSpot). */
export const setTethers = (set: TetherSet): ReturnType<typeof fatality> =>
  fatality(...TETHER_ROCKS[set], (portal, rockAt) => tetherSpot(portal, rockAt, tankKeepsClearOf(set)));

/* Meteorain's first set, for a melee: you bait a meteor under the boss, then drop it NE (M1) or
   SW (M2) in max melee, as the first Line Stack goes off NW through the rest of the party (wtfdig:
   "Melees close to bait meteors, then go NE/SW"). */
export function meleeFirstMeteor(s: SlotName): Scene {
  const ne = partyOf(s).lp === 1,
    other = otherLightParty(s),
    otherRock = ne ? METEOR_ROCKS.sw : METEOR_ROCKS.ne;
  const party = (x: SlotName, with_: PartySpot): PartySpot =>
    x === "MT" || x === "OT" ? FIRST_STACK_TANKS[x] : x === other ? with_ : stackedAt(x, FIRST_STACK);
  return {
    setup: [
      "The melee bait the first two meteors.",
      "The markers go on the two players closest to the boss.",
      "The first Line Stack goes off NW, behind the tanks.",
    ],
    ordered: true,
    // The tanks go in front once you answer: their spot is a tank's answer.
    boss: BOSS,
    overlays: [],
    party: { slot: s },
    // Both melee carry a meteor marker from the markers until the drop (cactbot's "--Meteor Markers 1--").
    headMark: { on: { t: "mark", x: 50, y: 50, label: s, role: "D" }, also: [other], you: true, at: 1, follow: true, marker: "meteor" },
    steps: [
      {
        q: "The melee bait the first meteors. Where do you go?",
        z: { c: CENTER, r: MELEE_BAIT_R },
        a: ["Under the boss.", "Be one of the two closest players, so the marker goes to you."],
        party: partyBy(s, (x) => party(x, "you")),
      },
      {
        q: "You have a meteor marker. Where do you drop it?",
        z: ne ? M1_METEOR : M2_METEOR,
        a: ne ? [asLine(METEOR_DROP.M1)] : [asLine(METEOR_DROP.M2), "It starts the SW row of rocks."],
        party: partyBy(s, (x) => party(x, otherRock)),
        revealAt: (p) => [meteorHit(p), rock(p)],
        // The first Line Stack goes NW through the party as the meteors land.
        reveal: [lineThrough(315), meteorHit(otherRock), rock(otherRock)],
        hits: [lineThrough(315), meteorHit(otherRock)],
      },
    ],
    rule: [...METEOR_ORDER_RULE, ...MELEE_METEOR_RULE],
  };
}

/* Meteorain's second set, for a melee or a ranged: the healers bait and drop theirs, and you stack
   behind the NE rock with the others, so the Line Stack breaks it (wtfdig: "Stand in NE line stack
   behind meteor"). */
export function secondLineStack(s: SlotName): Scene {
  const tethers = setTethers(2),
    healerRock = { H1: METEOR_ROCKS.nw, H2: METEOR_ROCKS.sw2 } as const;
  return {
    setup: [
      "Healers bait the second set of meteors.",
      "Two rocks are already down in max melee: one NE and one SW.",
      "Everyone else takes the Line Stack NE.",
    ],
    boss: BOSS,
    overlays: [rock(METEOR_ROCKS.ne), rock(METEOR_ROCKS.sw)],
    // The tank tethers, which each tank takes on its line.
    takeTethers: { lines: tethers.takes },
    // Everyone, you too, is where the first set left them: the melee by the rocks they dropped,
    // the ranged in the NW Line Stack. The healers go in for the markers.
    party: { slot: s, start: { ...firstSetEnds(s), H1: stackedAt("H1", CENTER), H2: stackedAt("H2", CENTER) } },
    // Both healers carry their meteor markers until they drop them.
    headMark: {
      on: { t: "mark", x: METEOR_ROCKS.nw[0], y: METEOR_ROCKS.nw[1], label: "H1", role: "H" },
      also: ["H2"],
      you: false,
      marker: "meteor",
    },
    steps: [
      {
        q: "Healers bait the second meteors. Where do you stand for the Line Stack?",
        z: { c: stackBehind(45), r: 7 },
        a: ["NE, behind the NE rock.", "The Line Stack breaks the rock.", walkOut(3, cactbot("Fearsome Fireball", 2))],
        party: partyBy(s, (x) => (x === "MT" || x === "OT" ? tethers.tanks[x] : x === "H1" || x === "H2" ? healerRock[x] : "you")),
        reveal: [
          lineThrough(45),
          meteorHit(healerRock.H1),
          rock(healerRock.H1),
          meteorHit(healerRock.H2),
          rock(healerRock.H2),
          burningRock(METEOR_ROCKS.ne),
        ],
        hits: [meteorHit(healerRock.H1), meteorHit(healerRock.H2)],
      },
    ],
    rule: LINE_STACK_RULE,
  };
}

/* Meteorain's third set, for a ranged: you bait a meteor under the boss, then drop it far SW (R1)
   or NE (R2), as the third Line Stack goes off NW through the rest of the party (wtfdig: "Ranged
   close to bait meteors, then go NE/SW"; Hector's video, 11:02 to 11:15). */
export function rangedThirdMeteor(s: SlotName): Scene {
  const sw = partyOf(s).lp === 1,
    other = otherLightParty(s),
    otherRock = sw ? METEOR_ROCKS.ne2 : METEOR_ROCKS.sw3;
  const tethers = setTethers(3);
  /** The others: the tanks on their tethers, the other ranged with you or on their rock, the rest
      in the Line Stack behind the NW rock. */
  const party = (x: SlotName, ranged: PartySpot): PartySpot =>
    x === "MT" || x === "OT" ? tethers.tanks[x] : x === other ? ranged : stackedAt(x, stackBehind(315));
  return {
    setup: [
      "The ranged bait the third set.",
      "Rocks: NW (from H1), and a row of two SW.",
      "The third Line Stack goes off NW, behind the NW rock.",
    ],
    ordered: true,
    // The NE rock, which the second Line Stack broke, is still there until it explodes.
    boss: BOSS,
    overlays: [
      { t: "rock", x: METEOR_ROCKS.ne[0], y: METEOR_ROCKS.ne[1], state: "burning", until: 0 },
      rock(METEOR_ROCKS.nw),
      rock(METEOR_ROCKS.sw),
      rock(METEOR_ROCKS.sw2),
    ],
    takeTethers: { lines: tethers.takes },
    // The healers are by their rocks, and the melee and ranged, you too, behind the NE rock,
    // where the second set left them.
    party: { slot: s, start: { ...secondSetEnds(s), ...tethers.tanks } },
    // Both ranged carry a meteor marker from the markers until the drop (cactbot's "--Meteor Markers 3--").
    headMark: { on: { t: "mark", x: 50, y: 50, label: s, role: "D" }, also: [other], you: true, at: 1, follow: true, marker: "meteor" },
    steps: [
      {
        q: "The ranged bait the third meteors. Where do you go?",
        z: THIRD_BAIT,
        a: [
          "Under the boss, away from the NE rock.",
          "Be one of the two closest players, so the marker goes to you.",
          "The broken NE rock explodes now: stay out of it.",
        ],
        party: partyBy(s, (x) => party(x, "you")),
        reveal: rockBlast(METEOR_ROCKS.ne),
        hits: [rockExplosion(METEOR_ROCKS.ne)],
      },
      {
        q: "You have a meteor marker. Where do you drop it?",
        z: sw ? R1_METEOR : R2_METEOR,
        a: sw
          ? [asLine(METEOR_DROP.R1), "In line with the other two SW rocks."]
          : [asLine(METEOR_DROP.R2), "The last Line Stack breaks it."],
        party: partyBy(s, (x) => party(x, otherRock)),
        revealAt: (p) => [meteorHit(p), rock(p)],
        // The third Line Stack breaks the NW rock just before the meteors land; it explodes after
        // the drop. Its spot must miss that explosion too.
        reveal: [lineThrough(315), burningRock(METEOR_ROCKS.nw), meteorHit(otherRock), rock(otherRock)],
        hits: [lineThrough(315), rockExplosion(METEOR_ROCKS.nw), meteorHit(otherRock)],
      },
    ],
    rule: [...METEOR_ORDER_RULE, ...RANGED_METEOR_RULE],
  };
}

/** The second Great Wall of Fire: the tanks share each hit, with no invuln, so it is back for
    Heartbreak Kick (the owner, 2026-12-04). */
export function wallOfFireScene(s: SlotName): Scene {
  const other = otherTank(s),
    spot = (j: number, x: SlotName): Point => (isTank(x) ? WALL_TANKS[j][x] : restSpot(x, BOSS, REACH));
  return {
    setup: [
      "Second Great Wall of Fire: two Shared Tank Busters, each a line from the boss.",
      "The tanks share each one: one in front, one behind on the line.",
      "No invuln: keep it for Heartbreak Kick.",
      "Each line leaves a fire trail that goes off a few seconds later.",
    ],
    ordered: true,
    boss: BOSS,
    overlays: [],
    party: { slot: s },
    steps: [
      // The radius is the app's choice: well inside the line, clear of the boss's hitbox.
      {
        q: "The first Shared Tank Buster. Where do you stand?",
        z: { c: spot(0, s), r: 4 },
        a: byTank(s, {
          MT: ["North of the boss, in front on the line.", "OT stands behind you: you share the hit."],
          OT: ["North of the boss, behind MT on the line.", "You share the hit with MT."],
        }),
        reveal: [wallOfFire(CENTER, 0)],
        hits: [],
        party: partyBy(s, (x) => spot(0, x)),
      },
      {
        q: "The second one turns 45 degrees clockwise. Where now?",
        z: { c: spot(1, s), r: 4 },
        a: byTank(s, {
          OT: ["NE of the boss, in front on the line.", "MT stands behind you.", "Stay out of the first fire trail."],
          MT: ["NE of the boss, behind OT on the line.", "Stay out of the first fire trail."],
        }),
        // The first line's fire trail goes off just after the second hit: it must miss you.
        reveal: [wallOfFire(CENTER, WALL_SECOND_FACING), wallTrail(CENTER, 0)],
        hits: [wallTrail(CENTER, 0)],
        party: partyBy(s, (x) => spot(1, x)),
      },
      {
        q: "The second fire trail goes off on your line. Where do you go?",
        z: WALL_STEP_OFF,
        stand: spot(2, s),
        a: ["Step out of the line, back to his front.", "Its fire trail goes off a few seconds after the hit."],
        reveal: [wallTrail(CENTER, WALL_SECOND_FACING)],
        hits: [wallTrail(CENTER, WALL_SECOND_FACING)],
        party: partyBy(s, (x) => (x === other ? spot(2, x) : restSpot(x, BOSS, REACH))),
      },
    ],
    rule: WALL_SHARED_RULE,
  };
}

/** The first Great Wall of Fire: the MT takes both hits alone with an invuln, and the OT waits off
    the lines (the owner, 2026-12-04). The MT answers each hit; the OT has one spot to find. */
export function wallOfFireInvulnScene(s: SlotName): Scene {
  return byTank(s, { MT: invulnMtScene, OT: invulnOtScene })();
}

/** Where player x stands at step j of the first Great Wall of Fire. */
const invulnSpot = (j: number, x: SlotName): Point => (isTank(x) ? WALL_INVULN_TANKS[j][x] : restSpot(x, BOSS, REACH));

const INVULN_SETUP = [
  "First Great Wall of Fire: two Tank Busters, each a line from the boss.",
  "MT uses an invuln and takes both hits alone.",
  "OT waits in front of the boss, off both lines.",
  "Each line leaves a fire trail that goes off a few seconds later.",
];

function invulnMtScene(): Scene {
  const s: SlotName = "MT";
  return {
    setup: INVULN_SETUP,
    ordered: true,
    boss: BOSS,
    overlays: [],
    party: { slot: s },
    steps: [
      // The radius is the app's choice, as in the shared version.
      {
        q: "The first Tank Buster. Where do you stand?",
        z: { c: invulnSpot(0, s), r: 4 },
        a: ["North of the boss, in front on the line.", "Invuln: you take both hits alone."],
        reveal: [wallOfFire(CENTER, 0)],
        hits: [],
        party: partyBy(s, (x) => invulnSpot(0, x)),
      },
      {
        q: "The second one turns 45 degrees clockwise. Where now?",
        z: { c: invulnSpot(1, s), r: 4 },
        a: ["NE of the boss, in front on the line.", "Your invuln still covers this hit.", "Stay out of the first fire trail."],
        reveal: [wallOfFire(CENTER, WALL_SECOND_FACING), wallTrail(CENTER, 0)],
        hits: [wallTrail(CENTER, 0)],
        party: partyBy(s, (x) => invulnSpot(1, x)),
      },
      {
        q: "The second fire trail goes off on your line. Where do you go?",
        z: WALL_STEP_OFF,
        stand: invulnSpot(2, s),
        a: ["Step out of the line, back to his front.", "Its fire trail goes off a few seconds after the hit."],
        reveal: [wallTrail(CENTER, WALL_SECOND_FACING)],
        hits: [wallTrail(CENTER, WALL_SECOND_FACING)],
        party: partyBy(s, (x) => invulnSpot(2, x)),
      },
    ],
    rule: WALL_INVULN_RULE,
  };
}

function invulnOtScene(): Scene {
  const s: SlotName = "OT";
  const all = [wallOfFire(CENTER, 0), wallOfFire(CENTER, WALL_SECOND_FACING), wallTrail(CENTER, 0), wallTrail(CENTER, WALL_SECOND_FACING)];
  return {
    setup: INVULN_SETUP,
    ordered: true,
    boss: BOSS,
    overlays: [],
    party: { slot: s },
    steps: [
      // One step, due as the last fire trail goes off: the OT waits there for the whole mechanic.
      // The MT is shown where it ends, stepped off the second line, as the full fight has it then.
      {
        q: "MT invulns both hits. Where do you wait?",
        z: { c: invulnSpot(0, s), r: 4 },
        a: ["NW of the boss, in max melee, off both lines.", "Stay out of both fire trails too."],
        reveal: all,
        hits: all,
        party: partyBy(s, (x) => invulnSpot(2, x)),
      },
    ],
    rule: WALL_INVULN_RULE,
  };
}

/** Great Wall of Fire for a player who does not play it: nothing to answer, so the full fight only
    moves the party with it (Fight.crowd). The tanks take the line busters at their spots, and the
    rest of the party stays in the rest formation. The first time (`invuln`) the MT takes both hits
    alone and the OT waits off the lines; the second time the tanks share each hit. */
export function wallOfFireCrowd(s: SlotName, invuln: boolean): Scene {
  const tanks = invuln ? invulnMtScene() : wallOfFireScene("MT"),
    spots = invuln ? WALL_INVULN_TANKS : WALL_TANKS;
  return {
    ...tanks,
    party: { slot: s },
    steps: tanks.steps.map((st, j) => ({ ...st, party: partyBy(s, (x) => (isTank(x) ? spots[j][x] : restSpot(x, BOSS, REACH))) })),
  };
}

/* Meteorain's first set, for a tank: the melee bait the meteors, and you and the other tank stand
   in front of the NW Line Stack, so you take its biggest hit (a wild charge). */
export function tankFirstStack(s: SlotName): Scene {
  const other = otherTank(s);
  return {
    setup: [
      "The melee bait the first two meteors.",
      "The first Line Stack goes off NW.",
      "It is a Wild Charge: the first in line takes the most damage.",
    ],
    ordered: true,
    boss: BOSS,
    overlays: [],
    headMark: meteorBaiters("M1", "M2", METEOR_ROCKS.ne),
    party: { slot: s, start: { M1: METEOR_ROCKS.ne, M2: METEOR_ROCKS.sw } },
    steps: [
      {
        q: "Where do you stand for the first Line Stack?",
        z: FIRST_STACK_FRONT,
        stand: byTank(s, FIRST_STACK_TANKS),
        a: ["NW, under the boss, in front of the Line Stack.", "Farther out than the melee who bait the meteors."],
        party: partyBy(s, (x) =>
          x === other
            ? byTank(other, FIRST_STACK_TANKS)
            : x === "M1"
              ? METEOR_ROCKS.ne
              : x === "M2"
                ? METEOR_ROCKS.sw
                : stackedAt(x, FIRST_STACK),
        ),
        // You take the Line Stack in front; the meteors land NE and SW and must miss you.
        reveal: [lineThrough(315), meteorHit(METEOR_ROCKS.ne), meteorHit(METEOR_ROCKS.sw)],
        hits: [meteorHit(METEOR_ROCKS.ne), meteorHit(METEOR_ROCKS.sw)],
      },
    ],
    rule: ["Tanks: in front of the first Line Stack.", "Then MT takes the northern tether, OT the southern one."],
  };
}

/* A tank's Meteorain tether: MT takes the tether to the northern rock, OT the southern one
   (Hector's video, 10:12; wtfdig). Set 2: NE and SW, while the healers bait and the rest stack NE.
   Set 3: NW and SW, while the ranged bait and the rest stack NW. Set 4: NE and the SW row's end,
   while the rest stack NE. Its hit does not cleave (Foregone Fatality, single-target). */
export function tankTetherScene(s: SlotName, set: TetherSet, given?: ReturnType<typeof fatality>): Scene {
  const tethers = given ?? setTethers(set),
    other = otherTank(s),
    mine = byTank(s, tethers.lines),
    north = s === "MT";
  const stackDeg = STACK_DEG[set];
  // What goes off as the tethers hit, or soon after while you are still there: the Line Stack, the
  // meteors baited this set, and the rock this set's Line Stack breaks, which explodes (Explosion).
  const drops = SET_DROPS[set];
  // Each set, the rock the last set broke explodes while you stand on your tether (Explosion, after
  // the next tethers come), and this set's Line Stack breaks its rock, which explodes once your
  // tether hit (Explosion again): stay out of both.
  const earlier: Point | undefined = set === 3 ? METEOR_ROCKS.ne : set === 4 ? METEOR_ROCKS.nw : undefined;
  const mineBroken = set === 2 ? METEOR_ROCKS.ne : set === 3 ? METEOR_ROCKS.nw : METEOR_ROCKS.ne2;
  const away = [lineThrough(stackDeg), ...drops.map(meteorHit), ...(earlier ? [rockExplosion(earlier)] : []), rockExplosion(mineBroken)];
  // On the click this set's rock burns: it explodes once you have left (Explosion).
  const shown = [lineThrough(stackDeg), ...drops.map(meteorHit), burningRock(mineBroken)];
  const onFloor: Point[] =
    set === 2
      ? [METEOR_ROCKS.ne, METEOR_ROCKS.sw]
      : set === 3
        ? [METEOR_ROCKS.nw, METEOR_ROCKS.sw, METEOR_ROCKS.sw2]
        : [METEOR_ROCKS.ne2, METEOR_ROCKS.sw, METEOR_ROCKS.sw2, METEOR_ROCKS.sw3];
  const otherSpot = tethers.tanks[other];
  const where = (x: SlotName): PartySpot =>
    x === other
      ? otherSpot
      : set === 2 && partyOf(x).role === "Healer"
        ? x === "H1"
          ? METEOR_ROCKS.nw
          : METEOR_ROCKS.sw2
        : set === 3 && x === "R1"
          ? METEOR_ROCKS.sw3
          : set === 3 && x === "R2"
            ? METEOR_ROCKS.ne2
            : stackedAt(x, stackBehind(stackDeg));
  return {
    setup: [
      "Two portals tether the two newest rocks.",
      "MT takes the tether to the northern rock, OT the southern one.",
      "That holds wherever the portals are, even across the arena.",
      "The hits do not cleave.",
    ],
    boss: BOSS,
    overlays: onFloor.map(rock),
    // Both tethers run to their rocks until each tank stands on its own, so the other tank's spot
    // shows only once you answer. They go once they hit (Foregone Fatality), when your step is due.
    takeTethers: { lines: tethers.takes },
    tethersResolve: 0,
    // The second set starts where the first left everyone: the tanks in front, under the boss. A
    // tether takes whoever stands in its path, so when the OT's runs through their spot it is
    // theirs from the start. Practice's third set adds a start (onEarlierTether); the last set
    // starts the tanks where they wait for it (lastLineStack).
    party: set === 2 ? { slot: s, start: firstSetEnds(s) } : { slot: s },
    steps: [
      {
        q: "Take your tether. Where do you stand?",
        // Anywhere on its line clear of what a tank keeps clear of; the shown spot is its middle.
        z: tetherLine(mine.portal, mine.rock, byTank(s, tethers.tanks), tankKeepsClearOf(set)),
        // The rock the last set broke explodes while you wait on your tether.
        cue: earlier ? rockBlast(earlier).map((o) => ({ ...o, until: 0 })) : [],
        a: [
          north ? "On the tether to the northern rock." : "On the tether to the southern rock.",
          "On its line, clear of the party and of every rock.",
          set === 4 ? "Not under the boss." : "Not under the boss: the meteor baiters stand there.",
        ],
        party: partyBy(s, where),
        reveal: shown,
        hits: away,
      },
    ],
    rule: ["Tethers: MT the northern rock, OT the southern one, from any portal.", "Stand on its line, clear of the party and the rocks."],
  };
}

/** Practice's first Great Wall of Fire, with the MT's invuln (m-gwof-invuln). */
export const wallOfFireInvulnDrill: Drill["build"] = (s) => wallOfFireInvulnScene(s);
/** Practice's second Great Wall of Fire, shared (m-gwof). */
export const wallOfFireDrill: Drill["build"] = (s) => wallOfFireScene(s);
/** Practice's Meteorain: First Set (m-meteor-1). */
export const meteorFirstDrill: Drill["build"] = (s) => {
  const lineStack = (): Scene => ({
    setup: ["The melee bait the first two meteors.", "They drop them in max melee, NE and SW.", "The first Line Stack goes off next."],
    ordered: true,
    boss: BOSS,
    overlays: [],
    // M1 and M2 carry their meteor markers until the meteors land (cactbot's "--Meteor Markers 1--").
    headMark: meteorBaiters("M1", "M2", METEOR_ROCKS.ne),
    // The melee stand on their meteors from the start (wtfdig). The tanks go in front once you
    // answer: their spot is a tank's answer.
    party: { slot: s, start: { M1: METEOR_ROCKS.ne, M2: METEOR_ROCKS.sw } },
    // The tanks take this first hit in front, at his hitbox, so the party stands past them, out of
    // the hitbox. The healers stay close: they bait the next meteors 3 seconds later.
    steps: [
      {
        q: "Where do you stand for the first Line Stack?",
        z: { c: polar(315, MELEE_R), r: 7 },
        party: partyBy(s, (x) =>
          x === "MT" || x === "OT" ? FIRST_STACK_TANKS[x] : x === "M1" ? METEOR_ROCKS.ne : x === "M2" ? METEOR_ROCKS.sw : "you",
        ),
        a: ["NW, in the Line Stack, behind the tanks.", "The tanks stand in front for this first one."],
        reveal: [lineThrough(315), meteorHit(METEOR_ROCKS.ne), meteorHit(METEOR_ROCKS.sw)],
        hits: [],
      },
    ],
    rule: METEOR_ORDER_RULE,
  });
  return byRole(s, { Melee: () => meleeFirstMeteor(s), Healer: lineStack, Ranged: lineStack, Tank: () => tankFirstStack(s) })();
};
/** Practice's Meteorain: Second Set (m-meteor-2). */
export const meteorSecondDrill: Drill["build"] = (s) =>
  byRole(s, {
    Melee: () => secondLineStack(s),
    Ranged: () => secondLineStack(s),
    Tank: () => tankTetherScene(s, 2),
    Healer: (): Scene => {
      const tethers = setTethers(2);
      // The tanks still stand where they took the first Line Stack, and the melee by their rocks.
      return {
        setup: [
          "Healers bait the second set of meteors.",
          "The markers go on the two players closest to the boss.",
          "Two rocks are already down in max melee: one NE and one SW.",
        ],
        boss: BOSS,
        overlays: [rock(METEOR_ROCKS.ne), rock(METEOR_ROCKS.sw)],
        // The tank tethers come just after the markers, with the second step.
        takeTethers: { from: 1, lines: tethers.takes },
        // Everyone, you too, is where the first set left them (firstSetEnds).
        party: { slot: s, start: firstSetEnds(s) },
        // Both healers carry a meteor marker from the markers until the drop: you, and the other
        // healer, who stands with you, then runs to their drop.
        headMark: {
          on: { t: "mark", x: 50, y: 50, label: s, role: "H" },
          also: [otherHealer(s)],
          you: true,
          at: 1,
          follow: true,
          marker: "meteor",
        },
        steps: [
          // The markers come at cactbot's "--Meteor Markers 2--": the healers must be the two closest
          // then (Hector's guide video, 9:43 to 9:59; wtfdig: "Bait meteor close").
          {
            q: "Healers bait the next meteors. Where do you go?",
            z: { c: CENTER, r: HITBOX },
            a: ["Under the boss.", "Be one of the two closest players, so the marker goes to you."],
            // Both healers go in (Hector's video, 9:43). The melee and ranged get ready behind the NE
            // rock for the Line Stack; the tanks wait for the tethers.
            party: partyBy(s, (x) =>
              x === "MT" || x === "OT" ? FIRST_STACK_TANKS[x] : partyOf(x).role === "Healer" ? "you" : NE_STACK_AT(x),
            ),
          },
          {
            q: "You have a meteor marker. Where do you drop it?",
            z: byHealer(s, { H1: H1_METEOR, H2: H2_METEOR }),
            a: byHealer(s, { H1: [asLine(METEOR_DROP.H1)], H2: [asLine(METEOR_DROP.H2), asLine(H2_METEOR_OUT)] }),
            // The tank tethers to M1's and M2's rocks come just after the markers. The second Line
            // Stack goes off NE, through the party, just before the meteors land, so it shows only
            // once you answer: drawn early, it would give away where the Line Stacks go. The NE rock
            // it breaks explodes 2.6 seconds after the meteors land (Explosion).
            // The other healer drops theirs; MT takes the tether to the northern rock, OT the southern (Hector's video, 10:12).
            party: partyBy(s, (x) =>
              x === "MT" || x === "OT" ? tethers.tanks[x] : partyOf(x).role === "Healer" ? otherHealerRock(s) : NE_STACK_AT(x),
            ),
            revealAt: (p) => [meteorHit(p), rock(p)],
            reveal: [lineThrough(45), meteorHit(otherHealerRock(s)), rock(otherHealerRock(s)), burningRock(METEOR_ROCKS.ne)],
            hits: [lineThrough(45), meteorHit(otherHealerRock(s))],
          },
        ],
        rule: [
          ...byHealer(s, {
            H1: ["H1 drops NW, in max melee."],
            H2: [
              "H2 drops SW, in a row with the first rock.",
              "That rock is in max melee.",
              "Two rocks too close together explode, so yours goes farther out.",
            ],
          }),
          "Icy Veins swaps H1 and H2 here, so do not mix guides.",
        ],
      };
    },
  })();
/** Practice's Meteorain: Third Set (m-meteor-3). */
export const meteorThirdDrill: Drill["build"] = (s) =>
  partyOf(s).role === "Ranged"
    ? rangedThirdMeteor(s)
    : partyOf(s).role === "Tank"
      ? onEarlierTether(s, tankTetherScene(s, 3))
      : (() => {
          const tethers = setTethers(3);
          return {
            setup: [
              "The ranged bait the third set.",
              "Rocks: NW (from H1), and a row of two SW.",
              "Each stack breaks the rock in front of it.",
            ],
            boss: BOSS,
            overlays: [rock(METEOR_ROCKS.nw), rock(METEOR_ROCKS.sw), rock(METEOR_ROCKS.sw2)],
            takeTethers: { lines: tethers.takes },
            // R1 and R2 carry their meteor markers until the meteors land (cactbot's "--Meteor Markers 3--").
            headMark: meteorBaiters("R1", "R2", METEOR_ROCKS.sw3),
            // The tanks are on their tethers, and the ranged in close for the meteor markers (Hector's
            // video, 11:02). The others, you too, are still where the second set left them: the
            // healers by their rocks, the melee behind the NE rock.
            party: {
              slot: s,
              start: { ...secondSetEnds(s), ...tethers.tanks, R1: stackedAt("R1", CENTER), R2: stackedAt("R2", CENTER) },
            },
            // The stack breaks the NW rock, which explodes 3 seconds later. The ranged's meteors land
            // SW and NE as it does.
            steps: [
              {
                q: "Where do you stand for this Line Stack?",
                z: { c: stackBehind(315), r: 7 },
                a: ["NW, behind the NW rock.", "Farther from the boss than the rock.", walkOut(4, cactbot("Fearsome Fireball", 3))],
                // R1 drops far SW, R2 NE in max melee (Hector's video, 11:15; wtfdig).
                party: partyBy(s, (x) =>
                  x === "MT" || x === "OT" ? tethers.tanks[x] : x === "R1" ? METEOR_ROCKS.sw3 : x === "R2" ? METEOR_ROCKS.ne2 : "you",
                ),
                // The NE rock, which the second Line Stack broke, explodes while you go.
                cue: rockBlast(METEOR_ROCKS.ne).map((o) => ({ ...o, until: 0 })),
                reveal: [lineThrough(315), burningRock(METEOR_ROCKS.nw), meteorHit(METEOR_ROCKS.sw3), meteorHit(METEOR_ROCKS.ne2)],
                hits: [],
              },
            ],
            rule: LINE_STACK_RULE,
          };
        })();
/** Meteorain's last Line Stack and Triple Tyrannhilation, for every role: a tank takes the last
    tether instead of the Line Stack. Practice and the full fight play it as it is. */
export function lastLineStack(s: SlotName): Scene {
  const tethers = setTethers(4);
  // The tanks take the last tethers; the rest stack behind the NE rock. Then everybody hides
  // behind the SW row (Hector's video, 11:35 to 12:02).
  const hide = partyBy(s, () => "you");
  const scene: Scene = {
    setup: ["The last stack has no meteor baits.", "Rocks: NE (from R2), and a row of three SW."],
    boss: BOSS,
    overlays: [rock(METEOR_ROCKS.ne2), rock(METEOR_ROCKS.sw), rock(METEOR_ROCKS.sw2), rock(METEOR_ROCKS.sw3)],
    // The tethers hit at the third Foregone Fatality, before the first step is due: they and their
    // portals go with that step's hit (BossMod turns ForegoneFatality off with that Line Stack).
    takeTethers: { lines: tethers.takes },
    tethersResolve: 0,
    // The ranged are on the rocks they dropped, the others, you too, where the third Line Stack was.
    // The tanks wait in max melee, east and south, until the last tethers show (LAST_TETHER_WAIT).
    party: { slot: s, start: { ...thirdSetEnds(s), ...LAST_TETHER_WAIT } },
    steps: [
      // The broken NE rock explodes while you run SW.
      {
        q: "Where do you stand for the fourth Line Stack?",
        z: { c: stackBehind(45), r: 7 },
        a: ["Behind the NE rock, to break it.", walkOut(5, cactbot("Fearsome Fireball", 4))],
        party: partyBy(s, (x) => (x === "MT" || x === "OT" ? tethers.tanks[x] : "you")),
        // The NW rock, which the third Line Stack broke, explodes while you go.
        cue: rockBlast(METEOR_ROCKS.nw).map((o) => ({ ...o, until: 0 })),
        reveal: [lineThrough(45), burningRock(METEOR_ROCKS.ne2)],
        hits: [],
      },
      // Three Shockwaves, one step each: each breaks the nearest rock of the SW row.
      {
        q: "Triple Tyrannhilation is next. Where do you hide?",
        z: TRIPLE_HIDE,
        a: ["SW, behind the row of three rocks.", "Stay until the third hit."],
        // The NE rock, which the fourth Line Stack broke, explodes while you go.
        cue: rockBlast(METEOR_ROCKS.ne2).map((o) => ({ ...o, until: 1 })),
        reveal: tripleHit(1),
        party: hide,
      },
      {
        q: "The first Shockwave broke the nearest rock. Where now?",
        z: TRIPLE_HIDE,
        a: ["Stay behind the row of rocks.", "Each Shockwave breaks the nearest rock."],
        reveal: tripleHit(2),
        party: hide,
      },
      {
        q: "Only the last rock is left. Where now?",
        z: TRIPLE_HIDE,
        a: ["Stay behind the last rock.", "It blocks the third and last Shockwave."],
        reveal: tripleHit(3),
        party: hide,
      },
    ],
    rule: TRIPLE_RULE,
  };
  // A tank takes the last tether instead of the Line Stack, then hides with everyone. Both tanks
  // start where they wait for it.
  if (partyOf(s).role !== "Tank") return scene;
  const tank = tankTetherScene(s, 4, tethers);
  return {
    ...scene,
    setup: ["You wait in max melee after your third tether.", ...tank.setup],
    overlays: tank.overlays,
    steps: [tank.steps[0], ...scene.steps.slice(1)],
    rule: [...tank.rule, ...LAST_TETHER_RULE, ...scene.rule],
  };
}

/** A tank's Meteorain drill for the third set, as Practice plays it: everyone starts where the
    second set left them, you and the other tank on its tethers. Those tethers were random, so the
    drill rolls them too, after the scene's own. The full fight plays the scene alone: there the
    tanks are already on the tethers they took. */
function onEarlierTether(s: SlotName, scene: Scene): Scene {
  const roll = () => setTethers(2);
  /** A tank who starts in the path of a new tether takes it at once: a tether takes whoever stands
      in its path, so it would be theirs before you answer. */
  const inNewPath = (tanks: Record<"MT" | "OT", Point>): boolean =>
    (scene.takeTethers?.lines ?? []).some((t) => Object.values(tanks).some((p) => takeTetherEnd(t, p) !== t.rock));
  // The app's choice: an earlier tether that would leave a tank in a new tether's path rolls again.
  let before = roll();
  while (inNewPath(before.tanks)) before = roll();
  return { ...scene, party: { slot: s, start: { ...secondSetEnds(s), ...before.tanks } } };
}

/** Practice's Meteorain: Last Line Stack (m-meteor-4). */
export const meteorLastDrill: Drill["build"] = (s) => lastLineStack(s);
