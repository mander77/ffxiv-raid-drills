// The Learn cards: one quiz card per mechanic question.

import { otherLightParty, partyOf } from "../../../../lib/party";
import { byHealer, byLp, byRole, bySlot } from "../../../../lib/slots";
import type { Question, QuizItem, SlotName } from "../../../../types";
import { TRAIL_DELAY } from "../attacks";
import {
  AVALANCHE_RULE,
  DANCE_NORTH_RULE,
  FIRST_WEAPON_RULE,
  FLATLINER_RULE,
  FOUR_WAY_RULE,
  kickRule,
  LAST_TETHER_RULE,
  MELEE_METEOR_RULE,
  METEOR_ORDER_RULE,
  massiveRule,
  ORBITAL_RULE,
  RANGED_METEOR_RULE,
  RAW_STEEL_RULE,
  TORNADO_RULE,
  TRIPLE_RULE,
  TWO_WAY_RULE,
  VOID_2_SPREAD_RULE,
  VOID_2_START_RULE,
} from "../rules";
import {
  asLine,
  COMET_FIXED_LIST,
  cometFixed,
  ECL_MELEE_WAIT,
  ECL_START_AT,
  METEOR_DROP,
  meteorDropOf,
  spotOf,
  TWO_WAY_MELEE_SIDE,
} from "../spots";
import { P1, P2, P3, P4, type Phase } from "../timeline";

/* ---------- mechanic questions ---------- */
function mq(id: string, order: number, phase: Phase, time: string, build: (s: SlotName) => Question): QuizItem {
  return { id, order, phase, time, build };
}
/** The answers of a player who does not heal about Charybdistopia: the tanks, melee and ranged. */
const CHARYB_DPS: Question = {
  prompt: "Charybdistopia goes off at 2:59. What does it do?",
  options: [
    { t: "Every player goes to 1 HP. Take no damage until the healers heal you.", correct: true },
    { t: "It kills the tank." },
    { t: "It is a Tank Buster." },
    { t: "Nothing happens." },
  ],
  why: ["The weapons start hitting at 3:15. Anyone still at 1 HP then dies.", "The healers heal the party before then."],
  rule: ["After Charybdistopia: take no damage until you are healed."],
};
/** Ecliptic Stampede's cards for a healer or a ranged: they bait the markers, so they share them. */
const ECL_CENTER_SUPPORT: Question = {
  prompt: "Ecliptic towers: where in the tower do you stand?",
  options: [
    { t: "Dead center. The melee stand on the edge.", correct: true },
    { t: "On the edge." },
    { t: "Just outside it." },
    { t: "Half in, half out." },
  ],
  why: ["Standing dead center makes the tether go to you, not to the melee."],
  rule: ["Healers and ranged: dead center of the tower."],
};
const ECL_TETHER_SUPPORT: Question = {
  prompt: "Ecliptic Stampede: a tether from a portal goes to you in your tower. Where do you take it?",
  options: [
    { t: "To the wall opposite your portal, then clockwise into the corner.", correct: true },
    { t: "Stay in the tower." },
    { t: "Into the middle." },
    { t: "Counterclockwise into the corner." },
  ],
  why: ["Go by your portal, not your tower.", "The four tethers form a # shape.", "That leaves the middle safe."],
  rule: ["Tether: go to the wall opposite your portal.", "Then clockwise into the corner."],
};
const ECL_TWO_SUPPORT: Question = {
  prompt: "Two-way Fireball. You dropped puddles along the NORTH wall. Where do you go?",
  options: [
    { t: "The west Line Stack, in max melee.", correct: true },
    { t: "The east Line Stack, in max melee." },
    { t: "NW, under the boss." },
    { t: "The middle." },
  ],
  why: [
    "With Fixed (3CJ) Ecliptic, your spot depends only on which wall you dropped puddles on.",
    "The melee bait it under the boss, in front of you.",
  ],
  rule: TWO_WAY_RULE,
};
/** Ecliptic Stampede: two marked on one side, and who moves. Each role learns its own pair. */
const ADJUST_WHY = ["Each wall needs one puddle dropper.", "The fixed adjust rule stops two people from moving immediately."];
const ADJUST_RULE = ["Same side? The one closer to the proximity AoE adjusts."];
const ADJUST_HEALERS: Question = {
  prompt: "Ecliptic Stampede: both healers get marked on the south side. Who moves?",
  options: [
    { t: "The one closer to the proximity AoE moves to the other side.", correct: true },
    { t: "H1 always moves." },
    { t: "Nobody moves." },
    { t: "Both move north." },
  ],
  why: ADJUST_WHY,
  rule: ADJUST_RULE,
};
const ADJUST_RANGED: Question = {
  prompt: "Ecliptic Stampede: both ranged get marked on the north side. Who moves?",
  options: [
    { t: "The one closer to the proximity AoE moves to the other side.", correct: true },
    { t: "R2 always moves." },
    { t: "Nobody moves." },
    { t: "Both move south." },
  ],
  why: ADJUST_WHY,
  rule: ADJUST_RULE,
};
/** Raw Steel Trophy's axe, for a tank: you stack with the other tank for the Shared Tank Buster. */
const RAW_AXE_TANK: Question = {
  prompt: "Raw Steel Trophy: the boss pulls out an axe. Where do you go?",
  options: [
    { t: "Stack with the other tank in front of the boss.", correct: true },
    { t: "Spread far out, like the party." },
    { t: "Stack south behind the boss with the party." },
    { t: "Spread NW and NE, one tank each." },
  ],
  why: [
    "The axe: one Shared Tank Buster on the two tanks, and six spread hits.",
    "The tanks stack in front to share it.",
    "The scythe is the opposite: the tanks spread.",
  ],
  rule: ["Axe: the tanks stack in front for the Shared Tank Buster."],
};
/** Comet's spread for a healer or a ranged: any open spot. */
const OPEN_SPREAD_OPTIONS: Question["options"] = [
  { t: "Any open spot, away from the tanks and melee.", correct: true },
  { t: "The SW intercardinal, next to the boss." },
  { t: "Stay stacked with the party." },
  { t: "Under the boss." },
];
/** Comet's spread: your fixed spot for a tank or a melee, any open spot for the others. */
function cometOptions(s: SlotName): Question["options"] {
  const spot = cometFixed(s);
  return spot
    ? [
        { t: "Your fixed spot: " + spot + ", in max melee.", correct: true },
        { t: "Any open spot, away from the tanks and melee." },
        { t: "Stay stacked with the party." },
        { t: "Under the boss." },
      ]
    : OPEN_SPREAD_OPTIONS;
}
/** A meteor drop answer: "Drop it NE, in max melee." */
const dropIt = (spot: string): string => "Drop it " + spot + ".";

export const LEARN_CARDS: QuizItem[] = [
  mq("k-raw-first", 1, P1, "0:18", () => ({
    prompt: "Raw Steel Trophy: the boss pulls out a scythe. What happens?",
    options: [
      { t: "Tanks spread, and the party stacks south behind the boss.", correct: true },
      { t: "Tanks stack, and the party spreads." },
      { t: "Every player takes a clock spot." },
      { t: "The party stacks north, in front of the boss." },
    ],
    why: [
      "The scythe cleaves three times.",
      "One cone on each tank, and one cone the rest of the party shares behind him.",
      "The axe is the opposite: a Shared Tank Buster and six spread hits.",
    ],
    rule: RAW_STEEL_RULE,
  })),
  // A tank gets its own card, so the empty tank values in the spread card below never show.
  mq("k-raw-axe", 1.1, P1, "0:18", (s) =>
    partyOf(s).role === "Tank"
      ? RAW_AXE_TANK
      : {
          prompt: "Raw Steel Trophy: the boss pulls out an axe. Where do you go?",
          options: [
            {
              t: bySlot(s, {
                H1: "Spread SSW, far out.",
                H2: "Spread SSE, far out.",
                M1: "Spread SW, in max melee.",
                M2: "Spread SE, in max melee.",
                R1: "Spread WSW, at the west wall.",
                R2: "Spread ESE, at the east wall.",
                MT: "",
                OT: "",
              }),
              correct: true,
            },
            {
              t: bySlot(s, {
                H1: "Spread SSE, far out.",
                H2: "Spread SSW, far out.",
                M1: "Spread SE, in max melee.",
                M2: "Spread SW, in max melee.",
                R1: "Spread ESE, at the east wall.",
                R2: "Spread WSW, at the west wall.",
                MT: "",
                OT: "",
              }),
            },
            { t: "Stack south behind the boss with the party." },
            { t: "Stack with the tanks in front of the boss." },
          ],
          why: [
            "The two tanks stack in front for a Shared Tank Buster.",
            "The other six each get an AoE, so they spread.",
            byRole(s, {
              Healer: "The healers take the far south spots: H1 SSW, H2 SSE.",
              Melee: "The melee stay in max melee: M1 SW, M2 SE.",
              Ranged: "The ranged take the walls: R1 WSW, R2 ESE.",
              Tank: "",
            }),
          ],
          rule: [
            bySlot(s, {
              H1: "Axe: your spread spot is SSW, far out.",
              H2: "Axe: your spread spot is SSE, far out.",
              M1: "Axe: your spread spot is SW, in max melee.",
              M2: "Axe: your spread spot is SE, in max melee.",
              R1: "Axe: your spread spot is WSW, at the west wall.",
              R2: "Axe: your spread spot is ESE, at the east wall.",
              MT: "",
              OT: "",
            }),
          ],
        },
  ),
  mq("k-raw-second", 9, P1, "2:36", () => ({
    prompt: "The first Raw Steel Trophy was an axe. What is the second one, at 2:36?",
    options: [
      { t: "A scythe. It is always the opposite of the first.", correct: true },
      { t: "An axe again." },
      { t: "It is random." },
      { t: "A sword." },
    ],
    why: ["The second Raw Steel Trophy always uses the weapon you did not see first."],
    rule: ["The second Raw Steel Trophy is the opposite of the first."],
  })),
  mq("k-raw-second-axe", 9.1, P1, "2:36", () => ({
    prompt: "The first Raw Steel Trophy was a scythe. What is the second one, at 2:36?",
    options: [
      { t: "An axe. It is always the opposite of the first.", correct: true },
      { t: "A scythe again." },
      { t: "It is random." },
      { t: "A sword." },
    ],
    why: ["The second Raw Steel Trophy always uses the weapon you did not see first."],
    rule: ["The second Raw Steel Trophy is the opposite of the first."],
  })),
  mq("k-first-weapon", 3, P1, "0:48", () => ({
    prompt: "Trophy Weapons: three weapons are on the floor. Which one does the boss do first?",
    options: [
      { t: "The one he turns to face. Then the other two, clockwise.", correct: true },
      { t: "Always the sword first." },
      { t: "The one closest to the tank, then counterclockwise." },
      { t: "A random one each time." },
    ],
    why: ["During the Assault Evolved cast, he faces his first weapon.", "After it, he goes clockwise through the other two."],
    rule: FIRST_WEAPON_RULE,
  })),
  mq("k-sword", 3.1, P1, "0:50 to 1:45", (s) => ({
    prompt: "The boss jumps to the SWORD. Where do you go?",
    options: [
      {
        t: bySlot(s, {
          H1: "The pocket behind him on his left, on the side he jumped from. Light party 1 stacks on you.",
          H2: "The pocket behind him on his right, on the side he jumped from. Light party 2 stacks on you.",
          M1: "The pocket behind him on his left, on the side he jumped from. Stack with H1.",
          M2: "The pocket behind him on his right, on the side he jumped from. Stack with H2.",
          R1: "The pocket behind him on his left, on the side he jumped from. Stack with H1.",
          R2: "The pocket behind him on his right, on the side he jumped from. Stack with H2.",
          MT: "The pocket behind him on his left, on the side he jumped from. Stack with H1.",
          OT: "The pocket behind him on his right, on the side he jumped from. Stack with H2.",
        }),
        correct: true,
      },
      {
        t: bySlot(s, {
          H1: "The pocket behind him on his right. Your light party stacks on you.",
          H2: "The pocket behind him on his left. Your light party stacks on you.",
          M1: "The pocket behind him on his right. Stack with your healer.",
          M2: "The pocket behind him on his left. Stack with your healer.",
          R1: "The pocket behind him on his right. Stack with your healer.",
          R2: "The pocket behind him on his left. Stack with your healer.",
          MT: "The pocket behind him on his right. Stack with your healer.",
          OT: "The pocket behind him on his left. Stack with your healer.",
        }),
      },
      { t: "Take your clock spot around the boss." },
      { t: "Party Stack in the middle." },
    ],
    why: [
      "The sword's cross lines up with the way he jumped.",
      "Two safe pockets are on the side he came from.",
      "Light party 1 takes the left one, light party 2 the right one.",
      byRole(s, {
        Healer: "Each pocket has a Light Party Stack on its healer, so your light party follows you.",
        Melee: "Each pocket has a Light Party Stack on its healer, so stack with yours.",
        Ranged: "Each pocket has a Light Party Stack on its healer, so stack with yours.",
        Tank: "Each pocket has a Light Party Stack on its healer, so stack with yours.",
      }),
    ],
    rule: [
      "Sword: look where he jumped from.",
      "Light party 1: left pocket. Light party 2: right pocket.",
      byRole(s, {
        Healer: "Stand a few steps in from the inner corner. You are the stack.",
        Melee: "Stand a few steps in from the inner corner, with your healer.",
        Ranged: "Stand a few steps in from the inner corner, with your healer.",
        Tank: "Stand a few steps in from the inner corner, with your healer.",
      }),
    ],
  })),
  mq("k-axe", 3.2, P1, "0:50 to 1:45", () => ({
    prompt: "The boss jumps to the AXE. Where do you go?",
    options: [
      { t: "Party Stack in the middle, out of the axe AoE.", correct: true },
      { t: "Take your clock spot." },
      { t: "Light Party Stacks, left and right." },
      { t: "Inside the axe AoE, next to the boss." },
    ],
    why: [
      "The axe is a point-blank AoE where it lands.",
      "It is also a Party Stack on a random healer.",
      "If the stack is on you, stay with the party.",
    ],
    rule: ["Axe jump: Party Stack in the middle, out of the AoE.", "Not like Raw Steel Trophy's axe, where the party spreads."],
  })),
  mq("k-scythe", 3.3, P1, "0:50 to 1:45", (s) => ({
    prompt: "The boss jumps to the SCYTHE. Where do you go?",
    options: [
      {
        t: bySlot(s, {
          H1: "Close in, at the butt (handle end) of the scythe.",
          H2: "Close in, at the point (blade end) of the scythe.",
          M1: "Close in, relative SW: between the butt and directly behind the boss.",
          M2: "Close in, relative SE: between the point and directly behind the boss.",
          R1: "Close in, relative NW: between the butt and directly in front of the boss.",
          R2: "Close in, relative NE: between the point and directly in front of the boss.",
          MT: "Close in, directly in front of the boss (relative north).",
          OT: "Close in, directly behind the boss (relative south).",
        }),
        correct: true,
      },
      {
        t: bySlot(s, {
          H1: "Close in, at the point (blade end) of the scythe.",
          H2: "Close in, at the butt (handle end) of the scythe.",
          M1: "Close in, relative SE: between the point and directly behind the boss.",
          M2: "Close in, relative SW: between the butt and directly behind the boss.",
          R1: "Close in, relative NE: between the point and directly in front of the boss.",
          R2: "Close in, relative NW: between the butt and directly in front of the boss.",
          MT: "Close in, directly behind the boss (relative south).",
          OT: "Close in, directly in front of the boss (relative north).",
        }),
      },
      { t: "Far out at the edge of the arena." },
      { t: "Stack with your light party." },
    ],
    why: [
      "The scythe puts a protean cone on every player.",
      "Every player takes their own clock spot close around him.",
      "Look Ahead: read the scythe on the floor before he lands.",
      byRole(s, {
        Healer: "H1 takes the butt end, H2 takes the point end.",
        Melee: "M1 relative SW, by the butt. M2 relative SE, by the point.",
        Ranged: "R1 relative NW, by the butt. R2 relative NE, by the point.",
        Tank: "MT directly in front of him, OT directly behind him.",
      }),
      "You do not need to work out his jump.",
    ],
    rule: [
      byRole(s, {
        Healer: "Scythe: H1 at the butt, H2 at the point, close in.",
        Melee: "Scythe, close in: M1 relative SW, by the butt. M2 relative SE, by the point.",
        Ranged: "Scythe, close in: R1 relative NW, by the butt. R2 relative NE, by the point.",
        Tank: "Scythe, close in: MT directly in front of him, OT directly behind him.",
      }),
    ],
  })),
  mq("k-void", 4, P1, "1:20", () => ({
    prompt: "Void Stardust starts. What do you do?",
    options: [
      {
        t: "Bait 3 puddles in max melee: start north of the boss, then drop each one just outside the last, clockwise. Then spread or stack.",
        correct: true,
      },
      { t: "Spread at max range and stand still." },
      { t: "Stack on the tank and do not move." },
      { t: "Bait 3 puddles far apart: north, then east, then south." },
    ],
    why: [
      "Three puddles drop under every player.",
      "Small steps, each just outside the last puddle, keep the puddles packed together.",
      "That leaves the rest of the arena free.",
    ],
    rule: [
      "Start north.",
      "Each puddle just outside the last, clockwise, in max melee.",
      "Stack: one more step clockwise, just past the third puddle.",
    ],
  })),
  mq("k-void-target", 4.1, P1, "1:30", () => ({
    prompt: "Void Stardust ends with Crushing Comet, the stack. Who is the stack on?",
    options: [{ t: "A healer.", correct: true }, { t: "The main tank." }, { t: "A random DPS." }, { t: "Every player has one." }],
    why: [
      "Comet puts a spread marker on every player.",
      "Crushing Comet puts one Party Stack on a healer.",
      "If it is on you, do not run away from the party.",
    ],
    rule: ["Comet = spread.", "Crushing Comet = Party Stack on a healer."],
  })),
  mq("k-void-spread", 4.2, P1, "1:30", (s) => ({
    prompt: "Void Stardust ends with Comet, the spread. Where do you go?",
    options: cometOptions(s),
    why: [
      "The spread is free for all, except for the tanks and melee.",
      `Fixed spots for tanks and melee: ${COMET_FIXED_LIST}.`,
      "Healers and ranged find open ground, for example at a cardinal between those spots.",
    ],
    rule: ["Comet spread: healers and ranged take any open spot.", `${COMET_FIXED_LIST}.`],
  })),
  mq("k-void-sprint", 4.3, P1, "1:30", (s) => ({
    prompt:
      "Void Stardust ends with a spread, and the first weapon of the second set is a scythe on the far side of the arena. How does the party get there in time?",
    options: [
      {
        t:
          byRole(s, {
            Healer: "Spread at any open spot as usual, then run.",
            Melee: "Spread at your fixed spot as usual, then run.",
            Ranged: "Spread at any open spot as usual, then run.",
            Tank: "Spread at your fixed spot as usual, then run.",
          }) + " Use Sprint or a movement ability if needed. A scholar can use Expedient for the party.",
        correct: true,
      },
      { t: "Spread anywhere, then wait for the boss to face the scythe." },
      { t: "Stay at the third puddle until the boss lands." },
      { t: "Mitigate it and stay put." },
    ],
    why: [
      "The second set of weapons is out during Void Stardust.",
      "Look Ahead: find the first weapon before the puddles.",
      "Stack or spread at the usual spots first, then run.",
      "If it is far: use Expedient, Sprint or a movement ability.",
    ],
    rule: ["Look Ahead: find the first weapon before the puddles.", "If it is far: use Expedient, Sprint or a movement ability."],
  })),
  mq("k-assault-2", 5, P1, "1:33", () => ({
    prompt: "Void Stardust is over and the second set of three weapons hangs around the boss. Which weapon does he go to first?",
    options: [
      { t: "The one with its flat side square to the boss. Then clockwise.", correct: true },
      { t: "The one he faced for the first set. Then clockwise." },
      { t: "The north one. Then counterclockwise." },
      { t: "The one closest to you." },
    ],
    why: [
      "He does not face a weapon before the cast, so read the weapons themselves.",
      "The one whose flat side faces him squarely goes first.",
      "The rest go clockwise, the same as the first set.",
    ],
    rule: ["Second set: flat side square to the boss goes first.", "Then clockwise."],
  })),
  mq("k-void-2-start", 5.9, P1, "1:50", () => ({
    prompt: "The third weapon of the second set went off. Void Stardust starts again. Where do you drop the first puddle?",
    options: [
      { t: "Directly behind the boss, in max melee, where he stands now.", correct: true },
      { t: "North of the boss, as in the first Void Stardust." },
      { t: "North of the middle of the arena, where the first one started." },
      { t: "Directly in front of the boss, in max melee." },
    ],
    why: [
      "The boss stays on the third weapon. He does not go back to the middle.",
      "The first puddle drops just after that weapon hit.",
      "Start directly behind the boss, then go clockwise around him.",
    ],
    rule: VOID_2_START_RULE,
  })),
  mq("k-void-2", 6, P1, "1:56", () => ({
    prompt: "The first Void Stardust ended with a STACK. How does the second one end?",
    options: [{ t: "Spread.", correct: true }, { t: "Stack again." }, { t: "Pair Stacks." }, { t: "A Tank Buster only." }],
    why: [
      "The ending is always the opposite of the first Void Stardust.",
      "Tanks and melee take the first spread's spots, turned with the boss.",
    ],
    rule: ["The second Void Stardust is always the opposite of the first.", ...VOID_2_SPREAD_RULE],
  })),
  mq("k-void-2-stack", 6.1, P1, "1:56", () => ({
    prompt: "The first Void Stardust ended with a SPREAD. How does the second one end?",
    options: [
      { t: "Party Stack on a healer.", correct: true },
      { t: "Spread again." },
      { t: "Pair Stacks." },
      { t: "A Tank Buster only." },
    ],
    why: ["The ending is always the opposite of the first Void Stardust.", "Stack one more step clockwise, just past the third puddle."],
    rule: ["The second Void Stardust is always the opposite of the first.", "Stack one more step clockwise, just past the third puddle."],
  })),
  mq("k-dance", 8, P1, "2:15", (s) => ({
    prompt: "Dance of Domination Trophy: what does it do to the party?",
    options: [
      { t: "Seven raidwide hits, and the last one is the biggest. Then Pair Stacks.", correct: true },
      { t: "One big Tank Buster." },
      { t: "It sets every player to 1 HP." },
      { t: "Nothing. It only draws lines." },
    ],
    why: [
      "The hits land from 2:21 to 2:26.",
      byRole(s, {
        Healer: "It is also a burst window for your DPS, so mitigation and heals matter here.",
        Melee: "It is also your burst window, so mitigate and keep hitting.",
        Ranged: "It is also your burst window, so mitigate and keep hitting.",
        Tank: "It is also a burst window, so mitigate and keep hitting.",
      }),
    ],
    rule: ["Mitigate Dance of Domination.", ...byRole(s, { Healer: ["Heal through it."], Melee: [], Ranged: [], Tank: [] })],
  })),
  mq("k-dance-north", 8.05, P1, "2:31", () => ({
    prompt: "Dance of Domination: the lines are on the floor. How do you find new north?",
    options: [
      { t: "The open side, with no outer line, is new south. New north is across from it.", correct: true },
      { t: "New north is always true north." },
      { t: "New north is where the boss faces." },
      { t: "New north is the side with two outer lines." },
    ],
    why: ["The pattern turns every pull, so you read it from the floor.", "Your pair spot is fixed relative to new north."],
    rule: DANCE_NORTH_RULE,
  })),
  mq("k-dance-pair", 8.1, P1, "2:31", (s) => ({
    prompt: "Dance of Domination pairs. Where do you go?",
    options: [
      {
        t: bySlot(s, {
          H1: "Relative SW, the outer spot, with R1.",
          H2: "Relative SE, the outer spot, with R2.",
          M1: "Relative west, the inner spot, with MT.",
          M2: "Relative east, the inner spot, with OT.",
          R1: "Relative SW, the outer spot, with H1.",
          R2: "Relative SE, the outer spot, with H2.",
          MT: "Relative west, the inner spot, with M1.",
          OT: "Relative east, the inner spot, with M2.",
        }),
        correct: true,
      },
      {
        t: bySlot(s, {
          H1: "Relative SE, the outer spot, with R2.",
          H2: "Relative SW, the outer spot, with R1.",
          M1: "Relative east, the inner spot, with OT.",
          M2: "Relative west, the inner spot, with MT.",
          R1: "Relative SE, the outer spot, with H2.",
          R2: "Relative SW, the outer spot, with H1.",
          MT: "Relative east, the inner spot, with M2.",
          OT: "Relative west, the inner spot, with M1.",
        }),
      },
      {
        t: bySlot(s, {
          H1: "Relative east, in max melee, with a tank.",
          H2: "Relative east, in max melee, with a tank.",
          M1: "Relative SW, the outer spot, with R1.",
          M2: "Relative SE, the outer spot, with R2.",
          R1: "Relative west, the inner spot, with MT.",
          R2: "Relative east, the inner spot, with OT.",
          MT: "Relative SW, the outer spot, with H1.",
          OT: "Relative SE, the outer spot, with H2.",
        }),
      },
      { t: "In the middle, with the party." },
    ],
    why: [
      "Two safe spots are by the inner waymarks, and two are farther out.",
      byRole(s, {
        Healer: "Healers and ranged take the outside spots.",
        Melee: "Tanks and melee take the inner spots.",
        Ranged: "Healers and ranged take the outside spots.",
        Tank: "Tanks and melee take the inner spots.",
      }),
    ],
    rule: byRole(s, {
      Healer: ["H1 and R1: relative SW.", "H2 and R2: relative SE."],
      Ranged: ["H1 and R1: relative SW.", "H2 and R2: relative SE."],
      Tank: ["MT and M1: relative west, the inner spot.", "OT and M2: relative east, the inner spot."],
      Melee: ["MT and M1: relative west, the inner spot.", "OT and M2: relative east, the inner spot."],
    }),
  })),
  mq("k-charyb", 10, P1, "2:59", (s) =>
    byRole<Question>(s, {
      Healer: {
        prompt: "Charybdistopia goes off at 2:59. What does it do, and what is your job?",
        options: [
          { t: "Every player goes to 1 HP. Heal the party immediately, yourself too.", correct: true },
          { t: "It kills the tank. Raise them." },
          { t: "It is a Tank Buster. Shield the tank." },
          { t: "Nothing. Keep doing damage." },
        ],
        why: ["The weapons start hitting at 3:15. Anyone still at 1 HP then dies.", "Save strong heals for this part."],
        rule: ["After Charybdistopia: heal the party before the first weapon."],
      },
      Melee: CHARYB_DPS,
      Ranged: CHARYB_DPS,
      Tank: CHARYB_DPS,
    }),
  ),
  mq("k-ult-tornado", 12, P1, "3:46", (s) => ({
    prompt: "The tornadoes are up after the last weapon. Which one do you bait?",
    options: [
      {
        t: bySlot(s, {
          H1: "The west tornado (D), on its north side.",
          H2: "The east tornado (B), on its south side.",
          M1: "The west tornado (D), on its south side.",
          M2: "The south tornado (C), on its east side.",
          R1: "The north tornado (A), on its west side.",
          R2: "The east tornado (B), on its north side.",
          MT: "The north tornado (A), on its east side.",
          OT: "The south tornado (C), on its west side.",
        }),
        correct: true,
      },
      {
        t: bySlot(s, {
          H1: "The east tornado (B), on its south side.",
          H2: "The west tornado (D), on its north side.",
          M1: "The south tornado (C), on its east side.",
          M2: "The west tornado (D), on its south side.",
          R1: "The east tornado (B), on its north side.",
          R2: "The north tornado (A), on its west side.",
          MT: "The south tornado (C), on its west side.",
          OT: "The north tornado (A), on its east side.",
        }),
      },
      {
        t: byRole(s, {
          Healer: "The north tornado (A), on its west side.",
          Melee: "The north tornado (A), on its west side.",
          Ranged: "The south tornado (C), on its west side.",
          Tank: "The north tornado (A), on its west side.",
        }),
      },
      { t: "None. Stay in the middle." },
    ],
    why: ["Each tornado cones its two closest players.", "Two players per tornado, so every player has one spot."],
    rule: TORNADO_RULE,
  })),
  mq("k-ult-spawn", 11.1, P1, "3:05", () => ({
    prompt: "Ultimate Trophy Weapons: the first weapon spawns south, slightly west. Where do the next ones spawn?",
    options: [
      { t: "NW, then clockwise: east, south, west, and north last.", correct: true },
      { t: "NE, then counterclockwise around the cardinals." },
      { t: "In random spots." },
      { t: "All six spawn immediately, and he faces the first." },
    ],
    why: [
      "The first spawn sets the direction.",
      "Slightly west: NW next, then clockwise.",
      "Slightly east: NE next, then counterclockwise.",
      "The last weapon is always north.",
      "He resolves them in the order they spawn.",
    ],
    rule: ["First spawn slightly west = clockwise.", "Slightly east = counterclockwise.", "The last weapon is always north."],
  })),
  mq("k-ult-touch", 12.1, P1, "3:46", () => ({
    prompt: "What happens if you walk into a tornado?",
    options: [
      { t: "Knockback and Damage Down.", correct: true },
      { t: "Nothing." },
      { t: "You die immediately." },
      { t: "You get healed." },
    ],
    why: ["Bait at the edge of your tornado.", "Do not stand in it."],
    rule: ["Never stand in a tornado."],
  })),
  mq("k-gwof", 14, P2, "4:13", (s) => ({
    prompt: "Great Wall of Fire: what is it, and what is your job?",
    options: [
      {
        t: byRole(s, {
          Healer: "Two Tank Busters. The first time, MT invulns both. Heal the tanks and stay out of the fire trails.",
          Melee: "Two Tank Busters on the tanks. Stay out of the fire trail it leaves.",
          Ranged: "Two Tank Busters on the tanks. Stay out of the fire trail it leaves.",
          Tank: "Two Tank Busters. The first time, MT invulns both. The second time, the tanks share each.",
        }),
        correct: true,
      },
      { t: "A raidwide. Mitigate it." },
      { t: "A Party Stack on a healer." },
      { t: "Proteans on every player." },
    ],
    why: [
      "First time: MT invulns both hits. OT waits off the lines.",
      "Second time: the tanks share each hit, with no invuln.",
      "The invuln must be back for Heartbreak Kick.",
      `Each fire trail goes off about ${TRAIL_DELAY} seconds later.`,
      "Stay out of it.",
    ],
    rule: [
      "Great Wall of Fire = two Tank Busters on the tanks.",
      byRole(s, {
        Healer: "First time, heal the MT. Second time, heal both tanks.",
        Melee: "Stay out of the fire trail.",
        Ranged: "Stay out of the fire trail.",
        Tank: "First time: MT invulns both. Second time: share them, no invuln.",
      }),
    ],
  })),
  mq("k-orbital", 15, P2, "4:26", () => ({
    prompt: "Orbital Omen with Fire and Fury. Where are you safe from Fire and Fury?",
    options: [
      { t: "At the boss's sides. It hits his front and back.", correct: true },
      { t: "Directly behind the boss." },
      { t: "Directly in front of the boss." },
      { t: "Anywhere far away." },
    ],
    why: ["The main tank points the boss north.", "Fire and Fury cleaves front and back, so the sides are safe."],
    rule: ["Fire and Fury: stand at the sides."],
  })),
  mq("k-orbital-move", 15.1, P2, "4:35", () => ({
    prompt: "Orbital Omen lines: how does Hector's dodge work?",
    options: [
      {
        t: "Stay under the boss, at his side. Before each set of lines, cross under the boss to the middle square those lines miss.",
        correct: true,
      },
      { t: "Run to the arena edge and wait it out." },
      { t: "Stand in front of the boss and do not move." },
      { t: "Stand behind the boss for the whole mechanic." },
    ],
    why: [
      "Start where the #2 lines cross.",
      "After the #1 lines and Fire and Fury: cross to the opposite middle square for #2.",
      "After #2: cross back. That column is done, and #3 and #4 miss it.",
    ],
    rule: ORBITAL_RULE,
  })),
  mq("k-meteor-order", 16, P2, "4:52", (s) => ({
    prompt: "Meteorain: who baits each set of meteors?",
    options: [
      { t: "Melee, then healers, then ranged.", correct: true },
      { t: "Healers, then ranged, then melee." },
      { t: "Tanks only." },
      { t: "Ranged, then melee, then healers." },
    ],
    why: [
      "The two players closest to the boss get the meteor markers.",
      "Each role steps in for its own set.",
      byRole(s, {
        Healer: "You bait the second set.",
        Melee: "You bait the first set.",
        Ranged: "You bait the third set.",
        Tank: "Tanks bait no meteors: you take the tethers.",
      }),
    ],
    rule: METEOR_ORDER_RULE,
  })),
  mq("k-meteor-bait", 16.05, P2, "4:53 to 5:13", (s) => {
    if (partyOf(s).role === "Tank")
      return {
        prompt: "Meteorain: the meteor markers go on the two players closest to the boss. Do you take one?",
        options: [
          { t: "No. The melee, then the healers, then the ranged go in for them.", correct: true },
          { t: "Yes: stand closest to the boss." },
          { t: "Only the main tank takes one." },
          { t: "Both tanks take one, every set." },
        ],
        why: ["Tanks bait no meteors: you take the tethers.", "For the first set, stand in front for the Line Stack."],
        rule: METEOR_ORDER_RULE,
      };
    const set = byRole(s, { Melee: "first", Healer: "second", Ranged: "third", Tank: "" });
    return {
      prompt: `Meteorain, ${set} set: you bait the meteors. Where do you go to get the marker?`,
      options: [
        { t: partyOf(s).role === "Ranged" ? "Under the boss, away from the NE rock." : "Under the boss.", correct: true },
        { t: "Max melee, where you drop the meteor." },
        { t: "Far out, at the edge of the arena." },
        { t: "In the Line Stack with the others." },
      ],
      why: [
        "The markers go on the two players closest to the boss.",
        "Go under the boss before they come, then drop the meteor.",
        ...(partyOf(s).role === "Ranged" ? ["The broken NE rock explodes as the markers come: stay out of it."] : []),
      ],
      rule: ["Your set: go under the boss for the marker.", "The two closest players get it."],
    };
  }),
  mq("k-meteor-drop", 16.1, P2, "5:01 to 5:21", (s) =>
    byRole<() => Question>(s, {
      Melee: () => ({
        prompt: "Meteorain, first set: you have a meteor marker. Where do you drop it?",
        options: [
          { t: dropIt(meteorDropOf(s)), correct: true },
          { t: dropIt(spotOf(METEOR_DROP, otherLightParty(s))) },
          { t: "Drop it NW, in max melee." },
          { t: "Drop it on the Party Stack." },
        ],
        why: [
          "The first Line Stack goes NW, so the meteors go NE and SW.",
          "M1 takes NE and M2 SW, so the rocks land apart.",
          "The SW rock starts the row of rocks that blocks Triple Tyrannhilation.",
        ],
        rule: MELEE_METEOR_RULE,
      }),
      Healer: () => ({
        prompt: "Meteorain, second set: you have a meteor marker. Where do you drop it?",
        options: [
          { t: dropIt(meteorDropOf(s)), correct: true },
          { t: dropIt(spotOf(METEOR_DROP, otherLightParty(s))) },
          { t: "Drop it NE, next to the first rock." },
          { t: "Drop it on the Party Stack." },
        ],
        why: [
          "Two rocks too close together explode.",
          "The first SW rock is already down, in max melee.",
          "So the SW drop goes farther out along the same row.",
          "This site uses wtfdig. Icy Veins swaps H1 and H2 here, so do not mix guides.",
        ],
        rule: ["H1: NW, in max melee.", "H2: SW, in the row, farther out."],
      }),
      Ranged: () => ({
        prompt: "Meteorain, third set: you have a meteor marker. Where do you drop it?",
        options: [
          { t: dropIt(meteorDropOf(s)), correct: true },
          { t: dropIt(spotOf(METEOR_DROP, otherLightParty(s))) },
          { t: "Drop it NW, in max melee." },
          { t: "Drop it on the Party Stack." },
        ],
        why: [
          "The third Line Stack goes NW, so the meteors go SW and NE.",
          "R1's rock ends the SW row of three rocks.",
          "R2's NE rock is the one the last Line Stack breaks.",
        ],
        rule: RANGED_METEOR_RULE,
      }),
      Tank: () => ({
        prompt: "Meteorain: two portals tether the two newest rocks. Which tether do you take?",
        options: [
          {
            t: s === "MT" ? "The tether to the northern rock. Stand on its line." : "The tether to the southern rock. Stand on its line.",
            correct: true,
          },
          { t: s === "MT" ? "The tether to the southern rock." : "The tether to the northern rock." },
          { t: "Neither: stack with the party." },
          { t: "Stand on the rock itself." },
        ],
        why: [
          "Each tether hits a rock unless a tank takes it.",
          "The main tank takes the northern rock's tether, the off tank the southern one.",
          "The hits do not cleave.",
        ],
        rule: ["MT: the northern rock's tether.", "OT: the southern rock's tether.", ...LAST_TETHER_RULE],
      }),
    })(),
  ),
  mq("k-meteor-stack", 16.2, P2, "5:10", () => ({
    prompt: "Meteorain, second set (healers baiting). Where does the rest of the party stack?",
    options: [
      { t: "Behind the NE rock, to break it.", correct: true },
      { t: "Behind the SW rocks." },
      { t: "Under the boss." },
      { t: "They spread." },
    ],
    why: ["The Line Stack breaks the first rock it hits.", "The party breaks the NE and NW rocks and keeps the SW row of rocks."],
    rule: ["Break the NE and NW rocks.", "Keep the SW row of rocks."],
  })),
  mq("k-triple", 17, P2, "5:43", () => ({
    prompt: "Triple Tyrannhilation: where do you go?",
    options: [
      { t: "SW, behind the row of three rocks.", correct: true },
      { t: "Under the boss." },
      { t: "NE, behind the last rock." },
      { t: "Spread at max range." },
    ],
    why: ["Three heavy hits. Only the rocks block them.", "Each hit breaks one rock, so you need a row of three rocks."],
    rule: TRIPLE_RULE,
  })),
  mq("k-split-side", 18, P3, "6:02", (s) => ({
    prompt: "Flatliner splits the arena. Where do you go?",
    options: [
      {
        t: bySlot(s, {
          H1: "West (light party 1), south end of the lineup.",
          H2: "East (light party 2), south end of the lineup.",
          M1: "West (light party 1), south end of the lineup.",
          M2: "East (light party 2), south end of the lineup.",
          R1: "West (light party 1), north end of the lineup.",
          R2: "East (light party 2), north end of the lineup.",
          MT: "West (light party 1), north end of the lineup.",
          OT: "East (light party 2), north end of the lineup.",
        }),
        correct: true,
      },
      {
        t: bySlot(s, {
          H1: "West (light party 1), north end of the lineup.",
          H2: "East (light party 2), north end of the lineup.",
          M1: "West (light party 1), north end of the lineup.",
          M2: "East (light party 2), north end of the lineup.",
          R1: "West (light party 1), south end of the lineup.",
          R2: "East (light party 2), south end of the lineup.",
          MT: "West (light party 1), south end of the lineup.",
          OT: "East (light party 2), south end of the lineup.",
        }),
      },
      {
        t: bySlot(s, {
          H1: "East (light party 2), south end of the lineup.",
          H2: "West (light party 1), south end of the lineup.",
          M1: "East (light party 2), south end of the lineup.",
          M2: "West (light party 1), south end of the lineup.",
          R1: "East (light party 2), north end of the lineup.",
          R2: "West (light party 1), north end of the lineup.",
          MT: "East (light party 2), north end of the lineup.",
          OT: "West (light party 1), north end of the lineup.",
        }),
      },
      { t: "Stay in the middle with the boss." },
    ],
    why: ["Hector No Buddies: light party 1 west, light party 2 east.", "Tanks and ranged go north, healers and melee south."],
    rule: FLATLINER_RULE,
  })),
  mq("k-split-kb", 19, P3, "6:29", () => ({
    prompt: "Arena Split towers: your tether's portal is on your side. Where do you get knocked?",
    options: [
      { t: "To the other platform, so the tether stretches.", correct: true },
      { t: "To the same platform." },
      { t: "Do not soak a tower." },
      { t: "Into the middle." },
    ],
    why: [
      "A tether ends on the platform across from its portal.",
      "Stand on the side of your tower facing the other platform.",
      "The tower knocks you straight across.",
    ],
    rule: [
      "Tether, portal on your side: get knocked across.",
      "Tether, portal already across: stay on your platform.",
      "No tether: stay, and land at the other end.",
    ],
  })),
  mq("k-split-fb", 19.1, P3, "6:35", () => ({
    prompt: "Fire Breath: you do NOT have a tether. What do you do?",
    options: [
      { t: "Go close to the boss to bait a Fire Breath.", correct: true },
      { t: "Stay at the far edge." },
      { t: "Stack with a tethered player." },
      { t: "Stand still." },
    ],
    why: [
      "Fire Breath marks the four closest players.",
      "The four players without tethers take it, so the tethered players do not get hit twice.",
    ],
    rule: ["No tether: go in and bait Fire Breath."],
  })),
  mq("k-split-corner", 19.2, P3, "6:44", () => ({
    prompt: "Lineup: you have a Fire Breath marker. Where do you stand?",
    options: [
      { t: "On the wall-side corner of your number waymark, out of the portal lines.", correct: true },
      { t: "At the platform edge." },
      { t: "Next to a tethered player." },
      { t: "In the middle of the platform." },
    ],
    why: [
      "The portal lines cover half of each platform, its whole length.",
      "A tether stretches across: a south portal means the north wall.",
      "Markers go to the waymark's corner nearest the wall.",
      "Take the corner on the side the portal lines leave safe.",
    ],
    rule: [
      "Tether: the wall away from your portal, out of the portal lines.",
      "Marker: the waymark's wall-side corner, out of the portal lines.",
    ],
  })),
  mq("k-split-towers23", 19.3, P3, "7:01", () => ({
    prompt: "Arena Split towers 2 and 3: which tower do you soak?",
    options: [
      { t: "The tower in the quadrant where you did your last tether or marker.", correct: true },
      { t: "Always your first tower." },
      { t: "The tower closest to the boss." },
      { t: "Any free tower." },
    ],
    why: ["You do the same mechanic again from where you ended.", "This keeps four players on each platform."],
    rule: ["Towers 2 and 3: the quadrant you ended in."],
  })),
  mq("k-massive", 20, P3, "7:25", (s) => ({
    prompt: "Massive Meteor: what is it?",
    options: [
      {
        t:
          "A five-hit stack on one player per platform. All four on the platform stack. " +
          byRole(s, { Healer: "Mitigate and heal.", Melee: "Mitigate it.", Ranged: "Mitigate it.", Tank: "Mitigate it." }),
        correct: true,
      },
      { t: "A Tank Buster." },
      { t: "Spread markers." },
      { t: "A knockback only." },
    ],
    why: [
      "All four on the platform share the damage.",
      "Stack in close, at the middle of the platform's inner edge.",
      byRole(s, {
        Healer: "Heal between the hits.",
        Melee: "Mitigate between the hits.",
        Ranged: "Mitigate between the hits.",
        Tank: "Mitigate between the hits.",
      }),
    ],
    rule: massiveRule(s),
  })),
  mq("k-slab", 21, P3, "7:39", () => ({
    prompt: "Arcadion Avalanche: the boss faces one platform. What do you do?",
    options: [
      { t: "Get knocked to the platform he is NOT facing. Then run to the side away from where he swings.", correct: true },
      { t: "Stay on the platform he faces." },
      { t: "Stand in the middle." },
      { t: "Get knocked to the platform he faces." },
    ],
    why: [
      "He grabs the platform he faces and kills every player on it.",
      "Then he turns and slams it down.",
      "The safe spot is on the side opposite his swing.",
    ],
    rule: AVALANCHE_RULE,
  })),
  mq("k-ecl-start", 26, P4, "8:54", (s) => ({
    prompt: "Ecliptic Stampede starts. Where do you go?",
    options: byRole(s, {
      Healer: () => [
        { t: ECL_START_AT[s] + ", to bait the markers.", correct: true },
        { t: asLine(ECL_START_AT[otherLightParty(s)]) },
        { t: "Under the boss with the melee." },
        { t: "North, with the ranged." },
      ],
      Melee: () => [
        { t: asLine(ECL_START_AT[s]), correct: true },
        { t: "SW, outside, to bait the markers." },
        { t: "SE, outside." },
        { t: "North, with the ranged." },
      ],
      Tank: () => [
        { t: asLine(ECL_START_AT[s]), correct: true },
        { t: "SW, outside, to bait the markers." },
        { t: "SE, outside." },
        { t: "North, with the ranged." },
      ],
      Ranged: () => [
        { t: ECL_START_AT[s] + ", to bait the markers.", correct: true },
        { t: asLine(ECL_START_AT[otherLightParty(s)]) },
        { t: "Under the boss with the melee." },
        { t: "South, with the healers." },
      ],
    })(),
    why: ["Healers and ranged stay out. Tanks and melee go in.", "Two of the four outside players get marked for puddles."],
    rule: ["Healers south, ranged north.", "Tanks and melee under the boss."],
  })),
  // A ranged learns the case of the two ranged, marked on the north side; the others, the two healers.
  mq("k-ecl-adjust", 26.1, P4, "8:54", (s) =>
    byRole(s, { Healer: ADJUST_HEALERS, Melee: ADJUST_HEALERS, Ranged: ADJUST_RANGED, Tank: ADJUST_HEALERS }),
  ),
  mq("k-ecl-prio", 26.2, P4, "9:17", (s) =>
    byRole<() => Question>(s, {
      Tank: () => ({
        prompt: "Ecliptic towers: two are tank towers. Which one do you soak?",
        options: [
          { t: "The first tank tower clockwise from A.", correct: s === "MT" },
          { t: "The first tank tower counterclockwise from A.", correct: s === "OT" },
          { t: "A two-player tower, on its edge." },
          { t: "None. Tanks stay under the boss." },
        ],
        why: [
          "MT takes the first tank tower clockwise from A.",
          "OT takes the first tank tower counterclockwise from A.",
          "A tank tower takes one player.",
        ],
        rule: ["Tank towers: MT clockwise, OT counterclockwise from A."],
      }),
      Melee: () => ({
        prompt: "Ecliptic towers: R1 and R2 have puddles. Which tower do you soak?",
        options: [
          { t: "The first two-player tower clockwise from A, on its edge.", correct: partyOf(s).lp === 1 },
          { t: "The first two-player tower counterclockwise from A, on its edge.", correct: partyOf(s).lp === 2 },
          { t: "The first tower clockwise from A." },
          { t: "None. Melee stay under the boss." },
        ],
        why: [
          "The tanks soak the tank towers: MT clockwise, OT counterclockwise.",
          "M1 goes clockwise, M2 counterclockwise.",
          "A healer or ranged soaks it with you.",
        ],
        rule: ["Tank towers: MT clockwise, OT counterclockwise from A.", "Two-player towers: M1 clockwise, M2 counterclockwise."],
      }),
      Healer: () => ({
        prompt: "Ecliptic towers: R1 and R2 have puddles. Which tower do you soak?",
        options: [
          { t: "The first two-player tower clockwise from A, with M1.", correct: byHealer(s, { H1: true, H2: false }) },
          { t: "The first two-player tower counterclockwise from A, with M2.", correct: byHealer(s, { H1: false, H2: true }) },
          { t: "The first tower clockwise from A." },
          { t: "None. Healers stay out of the towers." },
        ],
        why: [
          "The tanks soak the tank towers: MT clockwise, OT counterclockwise.",
          "M1 goes clockwise, M2 counterclockwise.",
          ...byHealer(s, {
            H1: ["H1 is first in H1 > H2 > R1 > R2, so H1 goes clockwise."],
            H2: ["H1 goes clockwise, so H2 goes counterclockwise."],
          }),
        ],
        rule: [
          "Tank towers: MT clockwise, OT counterclockwise from A.",
          "Two-player towers: M1 clockwise, M2 counterclockwise.",
          "No puddles? First in H1 > H2 > R1 > R2 goes clockwise.",
        ],
      }),
      Ranged: () => ({
        prompt: "Ecliptic towers: H1 and H2 have puddles. Which tower do you soak?",
        // The answer holds only when H1 and H2 are the marked ones, so it says so: the Cheat Sheet shows it alone.
        options: [
          { t: "H1 and H2 marked: the first two-player tower clockwise from A, with M1.", correct: partyOf(s).lp === 1 },
          { t: "H1 and H2 marked: the first two-player tower counterclockwise from A, with M2.", correct: partyOf(s).lp === 2 },
          { t: "The first tower clockwise from A." },
          { t: "None. Ranged stay out of the towers." },
        ],
        why: [
          "The tanks soak the tank towers: MT clockwise, OT counterclockwise.",
          "M1 goes clockwise, M2 counterclockwise.",
          byLp(
            s,
            "H1 and H2 are marked, so R1 comes first and goes clockwise.",
            "R1 comes first and goes clockwise, so R2 goes counterclockwise.",
          ),
        ],
        rule: [
          "Tank towers: MT clockwise, OT counterclockwise from A.",
          "Two-player towers: M1 clockwise, M2 counterclockwise.",
          "No puddles? First in H1 > H2 > R1 > R2 goes clockwise.",
        ],
      }),
    })(),
  ),
  mq("k-ecl-center", 26.3, P4, "9:17", (s) =>
    byRole<Question>(s, {
      Healer: ECL_CENTER_SUPPORT,
      Ranged: ECL_CENTER_SUPPORT,
      Tank: {
        prompt: "Ecliptic towers: where in your tank tower do you stand?",
        options: [
          { t: "Anywhere in it, alone. Its tether goes to you.", correct: true },
          { t: "Just outside it." },
          { t: "On the edge of a two-player tower." },
          { t: "Under the boss." },
        ],
        why: ["A tank tower takes one player: you.", "Nobody else is in it, so its tether goes to you.", "Keep out of the fire puddles."],
        rule: ["Tanks: anywhere in your tank tower, alone."],
      },
      Melee: {
        prompt: "Ecliptic towers: where in the tower do you stand?",
        options: [
          { t: "On the edge, by the boss. A healer or ranged stands dead center.", correct: true },
          { t: "Dead center." },
          { t: "Just outside it." },
          { t: "Half in, half out." },
        ],
        why: ["The player dead center gets the tether, so it does not go to you."],
        rule: ["Melee: on the edge of the tower, by the boss."],
      },
    }),
  ),
  mq("k-ecl-tether", 26.4, P4, "9:20", (s) =>
    byRole<() => Question>(s, {
      Healer: () => ECL_TETHER_SUPPORT,
      Ranged: () => ECL_TETHER_SUPPORT,
      Tank: () => ECL_TETHER_SUPPORT,
      Melee: () => ({
        prompt: "Ecliptic Stampede: the others take the tethers. Where do you wait?",
        options: [
          { t: `${spotOf(ECL_MELEE_WAIT, s)}, under the boss.`, correct: true },
          { t: `${spotOf(ECL_MELEE_WAIT, otherLightParty(s))}, under the boss.` },
          { t: "In a corner." },
          { t: "On the wall opposite a portal." },
        ],
        why: ["No tether goes to a melee.", "The four tethers form a # shape.", "That leaves the middle safe."],
        rule: [`Melee: wait under the boss. M1 ${ECL_MELEE_WAIT.M1}, M2 ${ECL_MELEE_WAIT.M2}.`],
      }),
    })(),
  ),
  mq("k-ecl-two", 26.5, P4, "9:31", (s) =>
    byRole<Question>(s, {
      Healer: ECL_TWO_SUPPORT,
      Ranged: ECL_TWO_SUPPORT,
      Tank: {
        prompt: "Two-way Fireball. You took a tether to a corner. Where do you go?",
        options: [
          { t: "The Line Stack on your corner's side, behind the players by the boss.", correct: true },
          { t: "The Line Stack on the other side." },
          { t: "NW, under the boss." },
          { t: "The middle." },
        ],
        why: ["A tethered player joins the Line Stack on their corner's side.", "The melee bait it under the boss, so stay farther out."],
        rule: TWO_WAY_RULE,
      },
      Melee: {
        prompt: "Two-way Fireball. Where do you go?",
        options: [
          { t: `The ${byLp(s, TWO_WAY_MELEE_SIDE.M1, TWO_WAY_MELEE_SIDE.M2)} Line Stack, under the boss.`, correct: true },
          { t: `The ${byLp(s, TWO_WAY_MELEE_SIDE.M2, TWO_WAY_MELEE_SIDE.M1)} Line Stack, under the boss.` },
          { t: "NW, under the boss." },
          { t: "The middle." },
        ],
        why: ["The melee bait the Line Stacks under the boss: M1 west, M2 east.", "The others stand behind you."],
        rule: TWO_WAY_RULE,
      },
    }),
  ),
  mq("k-ecl-four", 26.6, P4, "9:31", (s) => ({
    prompt: byRole(s, {
      Healer: "Four-way Fireball. You dropped puddles along the SOUTH wall. Where do you go?",
      Melee: "Four-way Fireball. Where do you go?",
      Ranged: "Four-way Fireball. You dropped puddles along the SOUTH wall. Where do you go?",
      Tank: "Four-way Fireball. You took a tether to a corner. Where do you go?",
    }),
    options: [
      {
        t: byRole(s, {
          Healer: "NE, under the boss.",
          Ranged: "NE, under the boss.",
          Tank: "Your corner's intercardinal, behind the player by the boss.",
          Melee: `${byLp(s, ECL_MELEE_WAIT.M1, ECL_MELEE_WAIT.M2)}, under the boss.`,
        }),
        correct: true,
      },
      { t: "NW, under the boss." },
      { t: "The east Line Stack." },
      { t: "The SW corner." },
    ],
    why: ["M1 is always SW, and M2 always SE.", "The two puddle droppers take NW and NE."],
    rule: FOUR_WAY_RULE,
  })),
  mq("k-hb", 28, P4, "9:53", (s) => ({
    prompt: "Heartbreak Kick: what is your job?",
    options: [
      {
        t: byRole(s, {
          Healer: "Soak it with the party, or heal the tanks if they invuln it.",
          Melee: "Soak it with the party, or stay in max melee if the tanks invuln it.",
          Ranged: "Soak it with the party, or stay out of the tower if the tanks invuln it.",
          Tank: "Soak it with the party, or with invulns: you and your co-tank decide who takes each set.",
        }),
        correct: true,
      },
      {
        t: byRole(s, {
          Healer: "Soak the tower alone.",
          Melee: "Soak the tower alone.",
          Ranged: "Soak the tower alone.",
          Tank: "Stay out of the tower, far from it.",
        }),
      },
      { t: "Raise the party." },
      { t: "Nothing. It is the enrage." },
    ],
    why: [
      "Two ways: the tanks soak it with invulns, or the party soaks it.",
      "Ask your lead which one you use.",
      "The tower hits 5, then 6, then 7 times.",
      "The real enrage is at 11:00.",
    ],
    rule: kickRule(s),
  })),
];
