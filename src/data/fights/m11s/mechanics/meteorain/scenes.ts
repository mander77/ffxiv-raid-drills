// Meteorain: the scenes, with their text and what they draw.

import { CENTER, polar, round2, takeTetherEnd } from "../../../../../lib/geometry";
import { isTank, otherLightParty, otherTank, partyBy, partyOf } from "../../../../../lib/party";
import { stackedAt } from "../../../../../lib/partyRoute";
import { byHealer, byJobType, byTank } from "../../../../../lib/roles";
import type { Drill, Overlay, PartySpot, Point, Role, Scene } from "../../../../../types";
import { HITBOX, lineStack, MELEE_R, meteorHit, rockBlast, rockExplosion, shockwave } from "../../attacks";
import { LAST_TETHER_RULE, LINE_STACK_RULE, MELEE_METEOR_RULE, METEOR_ORDER_RULE, RANGED_METEOR_RULE, TRIPLE_RULE } from "../../rules";
import { cactbot } from "../../sources";
import { asLine, H2_METEOR_OUT, METEOR_DROP } from "../../spots";
import { BOSS } from "../shared";
import { otherHealer } from "../void";
import {
  FIRST_STACK,
  FIRST_STACK_TANKS,
  fatality,
  firstSetEnds,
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
} from "./zones";

/** A rock on the arena. */
const rock = ([x, y]: Point): Overlay => ({ t: "rock", x, y });
/** How many seconds from `from` (a step's hit) until cactbot's Explosion line `explosion`, as text. */
const fuse = (explosion: number, from: number): string => round2(cactbot("Explosion", explosion) - from).toFixed(1);
/** A rock a Line Stack broke: burning, with glowing cracks. It explodes a few seconds later, with a
    later step. */
const burningRock = ([x, y]: Point): Overlay => ({ t: "rock", x, y, state: "burning" });
/** The answer line for a Line Stack that breaks a rock: how long until it explodes. */
const walkOut = (explosion: number, from: number): string => `It explodes ${fuse(explosion, from)} seconds later: walk out.`;
/** Shockwave n (from 1): it hits all but the shadow of the nearest rock still standing, then
    cracks that rock: it blocks no more hits. A rock cracked by the Shockwave before is gone, and so
    is the NE rock, which the fourth Line Stack broke and which exploded. */
const tripleHit = (n: number): Overlay[] => [
  shockwave(CENTER, SW_ROW[n - 1]),
  { t: "rock", x: METEOR_ROCKS.ne2[0], y: METEOR_ROCKS.ne2[1], state: "gone" },
  ...SW_ROW.slice(0, n).map(([x, y], i): Overlay => ({ t: "rock", x, y, state: i === n - 1 ? "broken" : "gone" })),
];
/** The meteor markers on two DPS of the party, `a` and `b`, while the first step is asked: they
    go when the meteors land. `at` is where `a` drops theirs. */
const meteorBaiters = (a: Role, b: Role, [x, y]: Point): Scene["headMark"] => ({
  on: { t: "mark", x, y, label: a },
  also: [b],
  you: false,
  marker: "meteor",
});
export const lineThrough = (deg: number): Overlay => lineStack(CENTER, stackBehind(deg));

/** The sets with tank tethers: 2 is the second set, 3 the third, 4 the last Line Stack. */
type TetherSet = 2 | 3 | 4;
/** What happens in one set with tank tethers. */
interface TetherSetFacts {
  /** Its tethers run to its two newest rocks: the northern one (the MT's), then the southern. */
  rocks: readonly [Point, Point];
  /** Where its Line Stack goes: through the rock in that direction. */
  stackDeg: number;
  /** Who baits a meteor in this set, and where they drop it. The meteors land as its tethers hit. */
  drops: Partial<Record<Role, Point>>;
  /** The rock the set before broke, which explodes while its tethers are up (Explosion). */
  earlier?: Point;
  /** The rock its Line Stack breaks, which explodes once its tethers hit (Explosion). */
  broken: Point;
  /** The other rocks on the floor while its tethers are up, which stay whole. */
  whole: readonly Point[];
}
const TETHER_SETS: Record<TetherSet, TetherSetFacts> = {
  2: {
    rocks: [METEOR_ROCKS.ne, METEOR_ROCKS.sw],
    stackDeg: 45,
    drops: { H1: METEOR_ROCKS.nw, H2: METEOR_ROCKS.sw2 },
    broken: METEOR_ROCKS.ne,
    whole: [METEOR_ROCKS.sw],
  },
  3: {
    rocks: [METEOR_ROCKS.nw, METEOR_ROCKS.sw2],
    stackDeg: 315,
    drops: { R1: METEOR_ROCKS.sw3, R2: METEOR_ROCKS.ne2 },
    earlier: METEOR_ROCKS.ne,
    broken: METEOR_ROCKS.nw,
    whole: [METEOR_ROCKS.sw, METEOR_ROCKS.sw2],
  },
  4: {
    rocks: [METEOR_ROCKS.ne2, METEOR_ROCKS.sw3],
    stackDeg: 45,
    drops: {},
    earlier: METEOR_ROCKS.nw,
    broken: METEOR_ROCKS.ne2,
    whole: [METEOR_ROCKS.sw, METEOR_ROCKS.sw2, METEOR_ROCKS.sw3],
  },
};
/** The meteors baited in a set, in the order the table lists them. */
const dropsOf = (f: TetherSetFacts): Point[] => Object.values(f.drops);
/** The rocks that explode while a set's tethers are up, or soon after: the one the set before
    broke, and the one this set's Line Stack breaks. */
const blastsOf = (f: TetherSetFacts): Point[] => (f.earlier ? [f.earlier, f.broken] : [f.broken]);
/** How far a tank on a tether stays from a rock that stays whole: the app's choice. */
const ROCK_ROOM = 6;
/** What a tank on a set's tether keeps clear of: that set's Line Stack, where the party stacks;
    its meteors as they land; the rocks that explode, as far as they explode; the other rocks, by
    ROCK_ROOM; and the boss's hitbox, where the meteor baiters stand (TANK_CLEAR outside it). The
    app's choice (the owner, 2026-12-04: not next to the party or the rocks). Only the first three
    are attacks: the rest is room the tank gives. */
const tankKeepsClearOf = (set: TetherSet): Overlay[] => {
  const f = TETHER_SETS[set];
  return [
    lineThrough(f.stackDeg),
    ...dropsOf(f).map(meteorHit),
    ...blastsOf(f).map(rockExplosion),
    ...f.whole.map(([x, y]): Overlay => ({ t: "aoe", x, y, r: ROCK_ROOM })),
    { t: "aoe", x: CENTER[0], y: CENTER[1], r: HITBOX + TANK_CLEAR },
  ];
};
/** A set's Foregone Fatality tethers, on random cardinals: each tank in the middle of the clear
    stretch of its own tether (tetherSpot). */
export const setTethers = (set: TetherSet): ReturnType<typeof fatality> =>
  fatality(...TETHER_SETS[set].rocks, (portal, rock) => tetherSpot(portal, rock, tankKeepsClearOf(set)));

/* Meteorain's first set, for a melee: you bait a meteor under the boss, then drop it NE (M1) or
   SW (M2) in max melee, as the first Line Stack goes off NW through the rest of the party (wtfdig:
   "Melees close to bait meteors, then go NE/SW"). */
function meleeFirstMeteor(role: Role): Scene {
  const ne = partyOf(role).lp === 1,
    other = otherLightParty(role),
    otherRock = ne ? METEOR_ROCKS.sw : METEOR_ROCKS.ne;
  const party = (x: Role, with_: PartySpot): PartySpot =>
    isTank(x) ? FIRST_STACK_TANKS[x] : x === other ? with_ : stackedAt(x, FIRST_STACK);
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
    party: { role },
    // Both melee carry a meteor marker from the markers until the drop (cactbot's "--Meteor Markers 1--").
    headMark: {
      on: { t: "mark", x: 50, y: 50, label: role },
      also: [other],
      you: true,
      stepIndex: 1,
      follow: true,
      marker: "meteor",
    },
    steps: [
      {
        question: "The melee bait the first meteors. Where do you go?",
        zone: { c: CENTER, r: MELEE_BAIT_R },
        answer: ["Under the boss.", "Be one of the two closest players, so the marker goes to you."],
        party: partyBy(role, (x) => party(x, "you")),
      },
      {
        question: "You have a meteor marker. Where do you drop it?",
        zone: ne ? M1_METEOR : M2_METEOR,
        answer: ne ? [asLine(METEOR_DROP.M1)] : [asLine(METEOR_DROP.M2), "It starts the SW row of rocks."],
        party: partyBy(role, (x) => party(x, otherRock)),
        revealOnSpot: (p) => [meteorHit(p), rock(p)],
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
function secondLineStack(role: Role): Scene {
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
    tethers: { take: { lines: tethers.takes } },
    // Everyone, you too, is where the first set left them: the melee by the rocks they dropped,
    // the ranged in the NW Line Stack. The healers go in for the markers.
    party: { role, start: { ...firstSetEnds(role), H1: stackedAt("H1", CENTER), H2: stackedAt("H2", CENTER) } },
    // Both healers carry their meteor markers until they drop them.
    headMark: {
      on: { t: "mark", x: METEOR_ROCKS.nw[0], y: METEOR_ROCKS.nw[1], label: "H1" },
      also: ["H2"],
      you: false,
      marker: "meteor",
    },
    steps: [
      {
        question: "Healers bait the second meteors. Where do you stand for the Line Stack?",
        zone: { c: stackBehind(45), r: 7 },
        answer: ["NE, behind the NE rock.", "The Line Stack breaks the rock.", walkOut(3, cactbot("Fearsome Fireball", 2))],
        party: partyBy(role, (x) => (isTank(x) ? tethers.tanks[x] : x === "H1" || x === "H2" ? healerRock[x] : "you")),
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
function rangedThirdMeteor(role: Role): Scene {
  const sw = partyOf(role).lp === 1,
    other = otherLightParty(role),
    otherRock = sw ? METEOR_ROCKS.ne2 : METEOR_ROCKS.sw3;
  const tethers = setTethers(3);
  /** The others: the tanks on their tethers, the other ranged with you or on their rock, the rest
      in the Line Stack behind the NW rock. */
  const party = (x: Role, ranged: PartySpot): PartySpot =>
    isTank(x) ? tethers.tanks[x] : x === other ? ranged : stackedAt(x, stackBehind(315));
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
    tethers: { take: { lines: tethers.takes } },
    // The healers are by their rocks, and the melee and ranged, you too, behind the NE rock,
    // where the second set left them.
    party: { role, start: { ...secondSetEnds(role), ...tethers.tanks } },
    // Both ranged carry a meteor marker from the markers until the drop (cactbot's "--Meteor Markers 3--").
    headMark: {
      on: { t: "mark", x: 50, y: 50, label: role },
      also: [other],
      you: true,
      stepIndex: 1,
      follow: true,
      marker: "meteor",
    },
    steps: [
      {
        question: "The ranged bait the third meteors. Where do you go?",
        zone: THIRD_BAIT,
        answer: [
          "Under the boss, away from the NE rock.",
          "Be one of the two closest players, so the marker goes to you.",
          "The broken NE rock explodes now: stay out of it.",
        ],
        party: partyBy(role, (x) => party(x, "you")),
        reveal: rockBlast(METEOR_ROCKS.ne),
        hits: [rockExplosion(METEOR_ROCKS.ne)],
      },
      {
        question: "You have a meteor marker. Where do you drop it?",
        zone: sw ? R1_METEOR : R2_METEOR,
        answer: sw
          ? [asLine(METEOR_DROP.R1), "In line with the other two SW rocks."]
          : [asLine(METEOR_DROP.R2), "The last Line Stack breaks it."],
        party: partyBy(role, (x) => party(x, otherRock)),
        revealOnSpot: (p) => [meteorHit(p), rock(p)],
        // The third Line Stack breaks the NW rock just before the meteors land; it explodes after
        // the drop. Its spot must miss that explosion too.
        reveal: [lineThrough(315), burningRock(METEOR_ROCKS.nw), meteorHit(otherRock), rock(otherRock)],
        hits: [lineThrough(315), rockExplosion(METEOR_ROCKS.nw), meteorHit(otherRock)],
      },
    ],
    rule: [...METEOR_ORDER_RULE, ...RANGED_METEOR_RULE],
  };
}

/* Meteorain's first set, for a tank: the melee bait the meteors, and you and the other tank stand
   in front of the NW Line Stack, so you take its biggest hit (a wild charge). */
function tankFirstStack(role: Role): Scene {
  const other = otherTank(role);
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
    party: { role, start: { M1: METEOR_ROCKS.ne, M2: METEOR_ROCKS.sw } },
    steps: [
      {
        question: "Where do you stand for the first Line Stack?",
        zone: FIRST_STACK_FRONT,
        stand: byTank(role, FIRST_STACK_TANKS),
        answer: ["NW, under the boss, in front of the Line Stack.", "Farther out than the melee who bait the meteors."],
        party: partyBy(role, (x) =>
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
export function tankTetherScene(role: Role, set: TetherSet, given?: ReturnType<typeof fatality>): Scene {
  const tethers = given ?? setTethers(set),
    other = otherTank(role),
    mine = byTank(role, tethers.lines),
    north = role === "MT";
  const f = TETHER_SETS[set],
    drops = dropsOf(f);
  // What goes off as the tethers hit, or soon after while you are still there: the Line Stack, the
  // meteors baited this set, and the rocks that explode. The rock the last set broke explodes while
  // you stand on your tether (Explosion, after the next tethers come), and this set's Line Stack
  // breaks its rock, which explodes once your tether hit (Explosion again): stay out of both.
  const away = [lineThrough(f.stackDeg), ...drops.map(meteorHit), ...blastsOf(f).map(rockExplosion)];
  // On the click this set's rock burns: it explodes once you have left (Explosion).
  const shown = [lineThrough(f.stackDeg), ...drops.map(meteorHit), burningRock(f.broken)];
  const onFloor: Point[] = [f.broken, ...f.whole];
  // The other tank on its tether, the meteor baiters on their drops, the rest in the Line Stack.
  const where = (x: Role): PartySpot => (x === other ? tethers.tanks[other] : (f.drops[x] ?? stackedAt(x, stackBehind(f.stackDeg))));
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
    tethers: { take: { lines: tethers.takes }, resolve: 0 },
    // The second set starts where the first left everyone: the tanks in front, under the boss. A
    // tether takes whoever stands in its path, so when the OT's runs through their spot it is
    // theirs from the start. Practice's third set adds a start (onEarlierTether); the last set
    // starts the tanks where they wait for it (lastLineStack).
    party: set === 2 ? { role, start: firstSetEnds(role) } : { role },
    steps: [
      {
        question: "Take your tether. Where do you stand?",
        // Anywhere on its line clear of what a tank keeps clear of; the shown spot is its middle.
        zone: tetherLine(mine.portal, mine.rock, byTank(role, tethers.tanks), tankKeepsClearOf(set)),
        // The rock the last set broke explodes while you wait on your tether.
        cue: f.earlier ? rockBlast(f.earlier).map((o) => ({ ...o, until: 0 })) : [],
        answer: [
          north ? "On the tether to the northern rock." : "On the tether to the southern rock.",
          "On its line, clear of the party and of every rock.",
          drops.length > 0 ? "Not under the boss: the meteor baiters stand there." : "Not under the boss.",
        ],
        party: partyBy(role, where),
        reveal: shown,
        hits: away,
      },
    ],
    rule: ["Tethers: MT the northern rock, OT the southern one, from any portal.", "Stand on its line, clear of the party and the rocks."],
  };
}

/* Meteorain's first set, for a healer or a ranged: the melee bait the meteors and drop them NE and
   SW, and you take the first Line Stack NW, behind the tanks. */
function firstLineStack(role: Role): Scene {
  return {
    setup: ["The melee bait the first two meteors.", "They drop them in max melee, NE and SW.", "The first Line Stack goes off next."],
    ordered: true,
    boss: BOSS,
    overlays: [],
    // M1 and M2 carry their meteor markers until the meteors land (cactbot's "--Meteor Markers 1--").
    headMark: meteorBaiters("M1", "M2", METEOR_ROCKS.ne),
    // The melee stand on their meteors from the start (wtfdig). The tanks go in front once you
    // answer: their spot is a tank's answer.
    party: { role, start: { M1: METEOR_ROCKS.ne, M2: METEOR_ROCKS.sw } },
    // The tanks take this first hit in front, at his hitbox, so the party stands past them, out of
    // the hitbox. The healers stay close: they bait the next meteors 3 seconds later.
    steps: [
      {
        question: "Where do you stand for the first Line Stack?",
        zone: { c: polar(315, MELEE_R), r: 7 },
        party: partyBy(role, (x) =>
          isTank(x) ? FIRST_STACK_TANKS[x] : x === "M1" ? METEOR_ROCKS.ne : x === "M2" ? METEOR_ROCKS.sw : "you",
        ),
        answer: ["NW, in the Line Stack, behind the tanks.", "The tanks stand in front for this first one."],
        reveal: [lineThrough(315), meteorHit(METEOR_ROCKS.ne), meteorHit(METEOR_ROCKS.sw)],
        hits: [],
      },
    ],
    rule: METEOR_ORDER_RULE,
  };
}

/* Meteorain's second set, for a healer: you bait a meteor under the boss, then drop it NW (H1) or
   SW (H2), as the second Line Stack goes off NE through the party. The tanks still stand where
   they took the first Line Stack, and the melee by their rocks. */
function healerSecondMeteor(role: Role): Scene {
  const tethers = setTethers(2);
  return {
    setup: [
      "Healers bait the second set of meteors.",
      "The markers go on the two players closest to the boss.",
      "Two rocks are already down in max melee: one NE and one SW.",
    ],
    boss: BOSS,
    overlays: [rock(METEOR_ROCKS.ne), rock(METEOR_ROCKS.sw)],
    // The tank tethers come just after the markers, with the second step.
    tethers: { take: { fromStep: 1, lines: tethers.takes } },
    // Everyone, you too, is where the first set left them (firstSetEnds).
    party: { role, start: firstSetEnds(role) },
    // Both healers carry a meteor marker from the markers until the drop: you, and the other
    // healer, who stands with you, then runs to their drop.
    headMark: {
      on: { t: "mark", x: 50, y: 50, label: role },
      also: [otherHealer(role)],
      you: true,
      stepIndex: 1,
      follow: true,
      marker: "meteor",
    },
    steps: [
      // The markers come at cactbot's "--Meteor Markers 2--": the healers must be the two closest
      // then (Hector's guide video, 9:43 to 9:59; wtfdig: "Bait meteor close").
      {
        question: "Healers bait the next meteors. Where do you go?",
        zone: { c: CENTER, r: HITBOX },
        answer: ["Under the boss.", "Be one of the two closest players, so the marker goes to you."],
        // Both healers go in (Hector's video, 9:43). The melee and ranged get ready behind the NE
        // rock for the Line Stack; the tanks wait for the tethers.
        party: partyBy(role, (x) => (isTank(x) ? FIRST_STACK_TANKS[x] : partyOf(x).jobType === "Healer" ? "you" : NE_STACK_AT(x))),
      },
      {
        question: "You have a meteor marker. Where do you drop it?",
        zone: byHealer(role, { H1: H1_METEOR, H2: H2_METEOR }),
        answer: byHealer(role, { H1: [asLine(METEOR_DROP.H1)], H2: [asLine(METEOR_DROP.H2), asLine(H2_METEOR_OUT)] }),
        // The tank tethers to M1's and M2's rocks come just after the markers. The second Line
        // Stack goes off NE, through the party, just before the meteors land, so it shows only
        // once you answer: drawn early, it would give away where the Line Stacks go. The NE rock
        // it breaks explodes 2.6 seconds after the meteors land (Explosion).
        // The other healer drops theirs; MT takes the tether to the northern rock, OT the southern (Hector's video, 10:12).
        party: partyBy(role, (x) =>
          isTank(x) ? tethers.tanks[x] : partyOf(x).jobType === "Healer" ? otherHealerRock(role) : NE_STACK_AT(x),
        ),
        revealOnSpot: (p) => [meteorHit(p), rock(p)],
        reveal: [lineThrough(45), meteorHit(otherHealerRock(role)), rock(otherHealerRock(role)), burningRock(METEOR_ROCKS.ne)],
        hits: [lineThrough(45), meteorHit(otherHealerRock(role))],
      },
    ],
    rule: [
      ...byHealer(role, {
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
}

/* Meteorain's third set, for a healer or a melee: the ranged bait the meteors, and you stack
   behind the NW rock, so the Line Stack breaks it. */
function thirdLineStack(role: Role): Scene {
  const tethers = setTethers(3);
  return {
    setup: ["The ranged bait the third set.", "Rocks: NW (from H1), and a row of two SW.", "Each stack breaks the rock in front of it."],
    boss: BOSS,
    overlays: [rock(METEOR_ROCKS.nw), rock(METEOR_ROCKS.sw), rock(METEOR_ROCKS.sw2)],
    tethers: { take: { lines: tethers.takes } },
    // R1 and R2 carry their meteor markers until the meteors land (cactbot's "--Meteor Markers 3--").
    headMark: meteorBaiters("R1", "R2", METEOR_ROCKS.sw3),
    // The tanks are on their tethers, and the ranged in close for the meteor markers (Hector's
    // video, 11:02). The others, you too, are still where the second set left them: the
    // healers by their rocks, the melee behind the NE rock.
    party: {
      role,
      start: { ...secondSetEnds(role), ...tethers.tanks, R1: stackedAt("R1", CENTER), R2: stackedAt("R2", CENTER) },
    },
    // The stack breaks the NW rock, which explodes 3 seconds later. The ranged's meteors land
    // SW and NE as it does.
    steps: [
      {
        question: "Where do you stand for this Line Stack?",
        zone: { c: stackBehind(315), r: 7 },
        answer: ["NW, behind the NW rock.", "Farther from the boss than the rock.", walkOut(4, cactbot("Fearsome Fireball", 3))],
        // R1 drops far SW, R2 NE in max melee (Hector's video, 11:15; wtfdig).
        party: partyBy(role, (x) => (isTank(x) ? tethers.tanks[x] : x === "R1" ? METEOR_ROCKS.sw3 : x === "R2" ? METEOR_ROCKS.ne2 : "you")),
        // The NE rock, which the second Line Stack broke, explodes while you go.
        cue: rockBlast(METEOR_ROCKS.ne).map((o) => ({ ...o, until: 0 })),
        reveal: [lineThrough(315), burningRock(METEOR_ROCKS.nw), meteorHit(METEOR_ROCKS.sw3), meteorHit(METEOR_ROCKS.ne2)],
        hits: [],
      },
    ],
    rule: LINE_STACK_RULE,
  };
}

/** Practice's Meteorain: First Set (m-meteor-1). */
export const meteorFirstDrill: Drill["build"] = (role) =>
  byJobType(role, {
    Melee: () => meleeFirstMeteor(role),
    Healer: () => firstLineStack(role),
    Ranged: () => firstLineStack(role),
    Tank: () => tankFirstStack(role),
  })();
/** Practice's Meteorain: Second Set (m-meteor-2). */
export const meteorSecondDrill: Drill["build"] = (role) =>
  byJobType(role, {
    Melee: () => secondLineStack(role),
    Ranged: () => secondLineStack(role),
    Tank: () => tankTetherScene(role, 2),
    Healer: () => healerSecondMeteor(role),
  })();
/** Practice's Meteorain: Third Set (m-meteor-3). */
export const meteorThirdDrill: Drill["build"] = (role) =>
  byJobType(role, {
    Ranged: () => rangedThirdMeteor(role),
    Tank: () => onEarlierTether(role, tankTetherScene(role, 3)),
    Healer: () => thirdLineStack(role),
    Melee: () => thirdLineStack(role),
  })();

/** Meteorain's last Line Stack and Triple Tyrannhilation, for every job type: a tank takes the last
    tether instead of the Line Stack. Practice and the full fight play it as it is. */
function lastLineStack(role: Role): Scene {
  const tethers = setTethers(4);
  // The tanks take the last tethers; the rest stack behind the NE rock. Then everybody hides
  // behind the SW row (Hector's video, 11:35 to 12:02).
  const hide = partyBy(role, () => "you");
  const scene: Scene = {
    setup: ["The last stack has no meteor baits.", "Rocks: NE (from R2), and a row of three SW."],
    boss: BOSS,
    overlays: [rock(METEOR_ROCKS.ne2), rock(METEOR_ROCKS.sw), rock(METEOR_ROCKS.sw2), rock(METEOR_ROCKS.sw3)],
    // The tethers hit at the third Foregone Fatality, before the first step is due: they and their
    // portals go with that step's hit (BossMod turns ForegoneFatality off with that Line Stack).
    tethers: { take: { lines: tethers.takes }, resolve: 0 },
    // The ranged are on the rocks they dropped, the others, you too, where the third Line Stack was.
    // The tanks wait in max melee, east and south, until the last tethers show (LAST_TETHER_WAIT).
    party: { role, start: { ...thirdSetEnds(role), ...LAST_TETHER_WAIT } },
    steps: [
      // The broken NE rock explodes while you run SW.
      {
        question: "Where do you stand for the fourth Line Stack?",
        zone: { c: stackBehind(45), r: 7 },
        answer: ["Behind the NE rock, to break it.", walkOut(5, cactbot("Fearsome Fireball", 4))],
        party: partyBy(role, (x) => (isTank(x) ? tethers.tanks[x] : "you")),
        // The NW rock, which the third Line Stack broke, explodes while you go.
        cue: rockBlast(METEOR_ROCKS.nw).map((o) => ({ ...o, until: 0 })),
        reveal: [lineThrough(45), burningRock(METEOR_ROCKS.ne2)],
        hits: [],
      },
      // Three Shockwaves, one step each: each breaks the nearest rock of the SW row.
      {
        question: "Triple Tyrannhilation is next. Where do you hide?",
        zone: TRIPLE_HIDE,
        answer: ["SW, behind the row of three rocks.", "Stay until the third hit."],
        // The NE rock, which the fourth Line Stack broke, explodes while you go.
        cue: rockBlast(METEOR_ROCKS.ne2).map((o) => ({ ...o, until: 1 })),
        reveal: tripleHit(1),
        party: hide,
      },
      {
        question: "The first Shockwave broke the nearest rock. Where now?",
        zone: TRIPLE_HIDE,
        answer: ["Stay behind the row of rocks.", "Each Shockwave breaks the nearest rock."],
        reveal: tripleHit(2),
        party: hide,
      },
      {
        question: "Only the last rock is left. Where now?",
        zone: TRIPLE_HIDE,
        answer: ["Stay behind the last rock.", "It blocks the third and last Shockwave."],
        reveal: tripleHit(3),
        party: hide,
      },
    ],
    rule: TRIPLE_RULE,
  };
  // A tank takes the last tether instead of the Line Stack, then hides with everyone. Both tanks
  // start where they wait for it.
  if (!isTank(role)) return scene;
  const tank = tankTetherScene(role, 4, tethers);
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
function onEarlierTether(role: Role, scene: Scene): Scene {
  const roll = () => setTethers(2);
  /** A tank who starts in the path of a new tether takes it at once: a tether takes whoever stands
      in its path, so it would be theirs before you answer. */
  const inNewPath = (tanks: Record<"MT" | "OT", Point>): boolean =>
    (scene.tethers?.take?.lines ?? []).some((t) => Object.values(tanks).some((p) => takeTetherEnd(t, p) !== t.rock));
  // The app's choice: an earlier tether that would leave a tank in a new tether's path rolls again.
  let before = roll();
  while (inNewPath(before.tanks)) before = roll();
  return { ...scene, party: { role, start: { ...secondSetEnds(role), ...before.tanks } } };
}

/** Practice's Meteorain: Last Line Stack (m-meteor-4). */
export const meteorLastDrill: Drill["build"] = (role) => lastLineStack(role);
