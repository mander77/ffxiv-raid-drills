// The Learn cards of Raw Steel Trophy, Assault Evolved and Ultimate Trophy Weapons.

import { isTank, otherLightParty } from "../../../../../lib/party";
import { byJobType, byRole } from "../../../../../lib/roles";
import type { Question } from "../../../../../types";
import { AXE_JUMP_RULE, FIRST_WEAPON_RULE, RAW_STEEL_RULE, TORNADO_RULE } from "../../rules";
import { axeDirsOf, axeSpreadOf } from "../../spots";
import { P1 } from "../../timeline";
import { type LearnGroup, mq } from "./shared";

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

export const RAW_STEEL: LearnGroup = {
  name: "Raw Steel",
  cards: [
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
    mq("k-raw-axe", 1.1, P1, "0:18", (role) =>
      isTank(role)
        ? RAW_AXE_TANK
        : {
            prompt: "Raw Steel Trophy: the boss pulls out an axe. Where do you go?",
            options: [
              {
                t: `Spread ${axeSpreadOf(role)}.`,
                correct: true,
              },
              // The other light party's spot: the mirror image.
              { t: `Spread ${axeSpreadOf(otherLightParty(role))}.` },
              { t: "Stack south behind the boss with the party." },
              { t: "Stack with the tanks in front of the boss." },
            ],
            why: [
              "The two tanks stack in front for a Shared Tank Buster.",
              "The other six each get an AoE, so they spread.",
              byJobType(role, {
                Healer: `The healers take the far south spots: ${axeDirsOf(["H1", "H2"])}.`,
                Melee: `The melee stay in max melee: ${axeDirsOf(["M1", "M2"])}.`,
                Ranged: `The ranged take the walls: ${axeDirsOf(["R1", "R2"])}.`,
                Tank: "",
              }),
            ],
            rule: [`Axe: your spread spot is ${axeSpreadOf(role)}.`],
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
  ],
};

export const WEAPONS: LearnGroup = {
  name: "Weapons",
  cards: [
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
    mq("k-sword", 3.1, P1, "0:50 to 1:45", (role) => ({
      prompt: "The boss jumps to the SWORD. Where do you go?",
      options: [
        {
          t: byRole(role, {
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
          t: byRole(role, {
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
        byJobType(role, {
          Healer: "Each pocket has a Light Party Stack on its healer, so your light party follows you.",
          Melee: "Each pocket has a Light Party Stack on its healer, so stack with yours.",
          Ranged: "Each pocket has a Light Party Stack on its healer, so stack with yours.",
          Tank: "Each pocket has a Light Party Stack on its healer, so stack with yours.",
        }),
      ],
      rule: [
        "Sword: look where he jumped from.",
        "Light party 1: left pocket. Light party 2: right pocket.",
        byJobType(role, {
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
      rule: [AXE_JUMP_RULE, "Stay out of the axe AoE."],
    })),
    mq("k-scythe", 3.3, P1, "0:50 to 1:45", (role) => ({
      prompt: "The boss jumps to the SCYTHE. Where do you go?",
      options: [
        {
          t: byRole(role, {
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
          t: byRole(role, {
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
        byJobType(role, {
          Healer: "H1 takes the butt end, H2 takes the point end.",
          Melee: "M1 relative SW, by the butt. M2 relative SE, by the point.",
          Ranged: "R1 relative NW, by the butt. R2 relative NE, by the point.",
          Tank: "MT directly in front of him, OT directly behind him.",
        }),
        "You do not need to work out his jump.",
      ],
      rule: [
        byJobType(role, {
          Healer: "Scythe: H1 at the butt, H2 at the point, close in.",
          Melee: "Scythe, close in: M1 relative SW, by the butt. M2 relative SE, by the point.",
          Ranged: "Scythe, close in: R1 relative NW, by the butt. R2 relative NE, by the point.",
          Tank: "Scythe, close in: MT directly in front of him, OT directly behind him.",
        }),
      ],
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
  ],
};

export const ULTIMATE: LearnGroup = {
  name: "Ultimate",
  cards: [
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
    mq("k-ult-tornado", 12, P1, "3:46", (role) => ({
      prompt: "The tornadoes are up after the last weapon. Which one do you bait?",
      options: [
        {
          t: byRole(role, {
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
          t: byRole(role, {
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
          t: byJobType(role, {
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
  ],
};
