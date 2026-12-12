// The Learn cards of Ecliptic Stampede and Heartbreak Kick.

import { isTank, otherLightParty, otherTank, partyOf } from "../../../../../lib/party";
import { byHealer, byJobType, byLp } from "../../../../../lib/roles";
import type { Question, Role } from "../../../../../types";
import { KICK_SETS } from "../../mechanics/ecliptic";
import {
  ECL_CENTER_RULE,
  ECL_MELEE_WAIT_RULE,
  ECL_PAIR_TOWER_RULE,
  ECL_PRIO_RULE,
  ECL_TANK_TOWER_RULE,
  ECL_TETHER_RULE,
  FOUR_WAY_RULE,
  kickRule,
  TWO_WAY_RULE,
} from "../../rules";
import { asLine, ECL_MELEE_WAIT, ECL_START_AT, ECL_TOWER_WAY, spotOf, TWO_WAY_MELEE_SIDE } from "../../spots";
import { P4 } from "../../timeline";
import { type LearnGroup, mq } from "./shared";

/** Which Ecliptic tank tower each tank takes. */
const ECL_TANK_TOWERS_WHY = `The tanks soak the tank towers: MT ${ECL_TOWER_WAY.MT}, OT ${ECL_TOWER_WAY.OT}.`;
/** Which way each melee counts to their two-player tower. */
const ECL_MELEE_WAY_WHY = `M1 goes ${ECL_TOWER_WAY.M1}, M2 ${ECL_TOWER_WAY.M2}.`;
/** Ecliptic Stampede's cards for a healer or a ranged: they bait the markers, so they share them. */
const ECL_CENTER_SUPPORT: Question = {
  prompt: "Ecliptic towers: where in the tower do you stand?",
  options: [
    { text: "Dead center. The melee stand on the edge.", correct: true },
    { text: "On the edge." },
    { text: "Just outside it." },
    { text: "Half in, half out." },
  ],
  why: ["Standing dead center makes the tether go to you, not to the melee."],
  rule: [ECL_CENTER_RULE],
};
const ECL_TETHER_SUPPORT: Question = {
  prompt: "Ecliptic Stampede: a tether from a portal goes to you in your tower. Where do you take it?",
  options: [
    { text: "To the wall opposite your portal, then clockwise to the corner.", correct: true },
    { text: "Stay in the tower." },
    { text: "Into the middle." },
    { text: "Counterclockwise to the corner." },
  ],
  why: ["Go by your portal, not your tower.", "The four tethers form a # shape.", "That leaves the middle safe."],
  rule: [ECL_TETHER_RULE],
};
const ECL_TWO_SUPPORT: Question = {
  prompt: "Two-way Fireball. You dropped puddles along the NORTH wall. Where do you go?",
  options: [
    { text: "The west Line Stack, in max melee.", correct: true },
    { text: "The east Line Stack, in max melee." },
    { text: "NW, under the boss." },
    { text: "The middle." },
  ],
  why: [
    "With Fixed (3CJ) Ecliptic, your spot depends only on which wall you dropped puddles on.",
    "The melee bait it under the boss, in front of you.",
  ],
  rule: TWO_WAY_RULE,
};
/** Ecliptic Stampede: two marked on one side, and who moves. Each job type learns its own pair. */
const ADJUST_WHY = ["Each wall needs one puddle dropper.", "The fixed adjust rule stops two people from moving immediately."];
const ADJUST_RULE = ["Same side? The one closer to the proximity AoE adjusts."];
const ADJUST_HEALERS: Question = {
  prompt: "Ecliptic Stampede: both healers get marked on the south side. Who moves?",
  options: [
    { text: "The one closer to the proximity AoE moves to the other side.", correct: true },
    { text: "H1 always moves." },
    { text: "Nobody moves." },
    { text: "Both move north." },
  ],
  why: ADJUST_WHY,
  rule: ADJUST_RULE,
};
const ADJUST_RANGED: Question = {
  prompt: "Ecliptic Stampede: both ranged get marked on the north side. Who moves?",
  options: [
    { text: "The one closer to the proximity AoE moves to the other side.", correct: true },
    { text: "R2 always moves." },
    { text: "Nobody moves." },
    { text: "Both move south." },
  ],
  why: ADJUST_WHY,
  rule: ADJUST_RULE,
};

export const ECLIPTIC: LearnGroup = {
  name: "Ecliptic",
  cards: [
    mq("k-ecl-start", 26, P4, "8:54", (role) => ({
      prompt: "Ecliptic Stampede starts. Where do you go?",
      options: byJobType(role, {
        Healer: () => [
          { text: ECL_START_AT[role] + ", to bait the markers.", correct: true },
          { text: asLine(ECL_START_AT[otherLightParty(role)]) },
          { text: "Under the boss with the melee." },
          { text: "North, with the ranged." },
        ],
        Melee: () => [
          { text: asLine(ECL_START_AT[role]), correct: true },
          { text: "SW, outside, to bait the markers." },
          { text: "SE, outside." },
          { text: "North, with the ranged." },
        ],
        Tank: () => [
          { text: asLine(ECL_START_AT[role]), correct: true },
          { text: "SW, outside, to bait the markers." },
          { text: "SE, outside." },
          { text: "North, with the ranged." },
        ],
        Ranged: () => [
          { text: ECL_START_AT[role] + ", to bait the markers.", correct: true },
          { text: asLine(ECL_START_AT[otherLightParty(role)]) },
          { text: "Under the boss with the melee." },
          { text: "South, with the healers." },
        ],
      })(),
      why: ["Healers and ranged stay out. Tanks and melee go in.", "Two of the four outside players get marked for puddles."],
      rule: ["Healers south, ranged north.", "Tanks and melee under the boss."],
    })),
    // A ranged learns the case of the two ranged, marked on the north side; the others, the two healers.
    mq("k-ecl-adjust", 26.1, P4, "8:54", (role) =>
      byJobType(role, { Healer: ADJUST_HEALERS, Melee: ADJUST_HEALERS, Ranged: ADJUST_RANGED, Tank: ADJUST_HEALERS }),
    ),
    mq("k-ecl-prio", 26.2, P4, "9:17", (role) =>
      byJobType<() => Question>(role, {
        Tank: () => ({
          prompt: "Ecliptic towers: two are tank towers. Which one do you soak?",
          options: [
            { text: "The first tank tower clockwise from A.", correct: spotOf(ECL_TOWER_WAY, role) === "clockwise" },
            { text: "The first tank tower counterclockwise from A.", correct: spotOf(ECL_TOWER_WAY, role) === "counterclockwise" },
            { text: "A two-player tower, on its edge." },
            { text: "None. Tanks stay under the boss." },
          ],
          why: [
            `MT takes the first tank tower ${ECL_TOWER_WAY.MT} from A.`,
            `OT takes the first tank tower ${ECL_TOWER_WAY.OT} from A.`,
            "A tank tower takes one player.",
          ],
          rule: [ECL_TANK_TOWER_RULE],
        }),
        Melee: () => ({
          prompt: "Ecliptic towers: R1 and R2 have puddles. Which tower do you soak?",
          options: [
            { text: "The first two-player tower clockwise from A, on its edge.", correct: spotOf(ECL_TOWER_WAY, role) === "clockwise" },
            {
              text: "The first two-player tower counterclockwise from A, on its edge.",
              correct: spotOf(ECL_TOWER_WAY, role) === "counterclockwise",
            },
            { text: "The first tower clockwise from A." },
            { text: "None. Melee stay under the boss." },
          ],
          why: [ECL_TANK_TOWERS_WHY, ECL_MELEE_WAY_WHY, "A healer or ranged soaks it with you."],
          rule: [ECL_TANK_TOWER_RULE, ECL_PAIR_TOWER_RULE],
        }),
        Healer: () => ({
          prompt: "Ecliptic towers: R1 and R2 have puddles. Which tower do you soak?",
          options: [
            { text: "The first two-player tower clockwise from A, with M1.", correct: byHealer(role, { H1: true, H2: false }) },
            { text: "The first two-player tower counterclockwise from A, with M2.", correct: byHealer(role, { H1: false, H2: true }) },
            { text: "The first tower clockwise from A." },
            { text: "None. Healers stay out of the towers." },
          ],
          why: [
            ECL_TANK_TOWERS_WHY,
            ECL_MELEE_WAY_WHY,
            ...byHealer(role, {
              H1: ["H1 is first in H1 > H2 > R1 > R2, so H1 goes clockwise."],
              H2: ["H1 goes clockwise, so H2 goes counterclockwise."],
            }),
          ],
          rule: [ECL_TANK_TOWER_RULE, ECL_PAIR_TOWER_RULE, ECL_PRIO_RULE],
        }),
        Ranged: () => ({
          prompt: "Ecliptic towers: H1 and H2 have puddles. Which tower do you soak?",
          // The answer holds only when H1 and H2 are the marked ones, so it says so: the Cheat Sheet shows it alone.
          options: [
            { text: "H1 and H2 marked: the first two-player tower clockwise from A, with M1.", correct: partyOf(role).lp === 1 },
            { text: "H1 and H2 marked: the first two-player tower counterclockwise from A, with M2.", correct: partyOf(role).lp === 2 },
            { text: "The first tower clockwise from A." },
            { text: "None. Ranged stay out of the towers." },
          ],
          why: [
            ECL_TANK_TOWERS_WHY,
            ECL_MELEE_WAY_WHY,
            byLp(
              role,
              "H1 and H2 are marked, so R1 comes first and goes clockwise.",
              "R1 comes first and goes clockwise, so R2 goes counterclockwise.",
            ),
          ],
          rule: [ECL_TANK_TOWER_RULE, ECL_PAIR_TOWER_RULE, ECL_PRIO_RULE],
        }),
      })(),
    ),
    mq("k-ecl-center", 26.3, P4, "9:17", (role) =>
      byJobType<Question>(role, {
        Healer: ECL_CENTER_SUPPORT,
        Ranged: ECL_CENTER_SUPPORT,
        Tank: {
          prompt: "Ecliptic towers: where in your tank tower do you stand?",
          options: [
            { text: "Anywhere in it, alone. Its tether goes to you.", correct: true },
            { text: "Just outside it." },
            { text: "On the edge of a two-player tower." },
            { text: "Under the boss." },
          ],
          why: ["A tank tower takes one player: you.", "Nobody else is in it, so its tether goes to you.", "Keep out of the fire puddles."],
          rule: ["Tanks: anywhere in your tank tower, alone."],
        },
        Melee: {
          prompt: "Ecliptic towers: where in the tower do you stand?",
          options: [
            { text: "On the edge, by the boss. A healer or ranged stands dead center.", correct: true },
            { text: "Dead center." },
            { text: "Just outside it." },
            { text: "Half in, half out." },
          ],
          why: ["The player dead center gets the tether, so it does not go to you."],
          rule: ["Melee: on the edge of the tower, by the boss."],
        },
      }),
    ),
    mq("k-ecl-tether", 26.4, P4, "9:20", (role) =>
      byJobType<() => Question>(role, {
        Healer: () => ECL_TETHER_SUPPORT,
        Ranged: () => ECL_TETHER_SUPPORT,
        Tank: () => ECL_TETHER_SUPPORT,
        Melee: () => ({
          prompt: "Ecliptic Stampede: the others take the tethers. Where do you wait?",
          options: [
            { text: `${spotOf(ECL_MELEE_WAIT, role)}, under the boss.`, correct: true },
            { text: `${spotOf(ECL_MELEE_WAIT, otherLightParty(role))}, under the boss.` },
            { text: "In a corner." },
            { text: "On the wall opposite a portal." },
          ],
          why: ["No tether goes to a melee.", "The four tethers form a # shape.", "That leaves the middle safe."],
          rule: [ECL_MELEE_WAIT_RULE],
        }),
      })(),
    ),
    mq("k-ecl-two", 26.5, P4, "9:31", (role) =>
      byJobType<Question>(role, {
        Healer: ECL_TWO_SUPPORT,
        Ranged: ECL_TWO_SUPPORT,
        Tank: {
          prompt: "Two-way Fireball. You took a tether to a corner. Where do you go?",
          options: [
            { text: "The Line Stack on your corner's side, behind the players by the boss.", correct: true },
            { text: "The Line Stack on the other side." },
            { text: "NW, under the boss." },
            { text: "The middle." },
          ],
          why: ["A tethered player joins the Line Stack on their corner's side.", "The melee bait it under the boss, so stay farther out."],
          rule: TWO_WAY_RULE,
        },
        Melee: {
          prompt: "Two-way Fireball. Where do you go?",
          options: [
            { text: `The ${byLp(role, TWO_WAY_MELEE_SIDE.M1, TWO_WAY_MELEE_SIDE.M2)} Line Stack, under the boss.`, correct: true },
            { text: `The ${byLp(role, TWO_WAY_MELEE_SIDE.M2, TWO_WAY_MELEE_SIDE.M1)} Line Stack, under the boss.` },
            { text: "NW, under the boss." },
            { text: "The middle." },
          ],
          why: ["The melee bait the Line Stacks under the boss: M1 west, M2 east.", "The others stand behind you."],
          rule: TWO_WAY_RULE,
        },
      }),
    ),
    mq("k-ecl-four", 26.6, P4, "9:31", (role) => ({
      prompt: byJobType(role, {
        Healer: "Four-way Fireball. You dropped puddles along the SOUTH wall. Where do you go?",
        Melee: "Four-way Fireball. Where do you go?",
        Ranged: "Four-way Fireball. You dropped puddles along the SOUTH wall. Where do you go?",
        Tank: "Four-way Fireball. You took a tether to a corner. Where do you go?",
      }),
      options: [
        {
          text: byJobType(role, {
            Healer: "NE, under the boss.",
            Ranged: "NE, under the boss.",
            Tank: "Your corner's intercardinal, behind the player by the boss.",
            Melee: `${byLp(role, ECL_MELEE_WAIT.M1, ECL_MELEE_WAIT.M2)}, under the boss.`,
          }),
          correct: true,
        },
        { text: "NW, under the boss." },
        { text: "The east Line Stack." },
        { text: "The SW corner." },
      ],
      why: ["M1 is always SW, and M2 always SE.", "The two puddle droppers take NW and NE."],
      rule: FOUR_WAY_RULE,
    })),
  ],
};

/** Your job in Heartbreak Kick, in one line: a tank soaks one set alone, everyone the last. */
const kickJob = (role: Role): string =>
  byJobType(role, {
    Healer: "Stay out and heal while a tank soaks. Soak the 7 hits with the party.",
    Melee: "Stay in max melee while a tank soaks. Soak the 7 hits with the party.",
    Ranged: "Stay out while a tank soaks. Soak the 7 hits with the party.",
    Tank: `Soak the ${KICK_SETS.find((s) => s.soaker === role)?.hits} hits alone with an invuln, then the 7 hits with the party.`,
  });

export const HEARTBREAK: LearnGroup = {
  name: "Heartbreak",
  cards: [
    mq("k-hb", 28, P4, "9:53", (role) => ({
      prompt: "Heartbreak Kick: what is your job?",
      options: [
        { text: kickJob(role), correct: true },
        // A tank's incorrect answer is the co-tank's set.
        { text: isTank(role) ? kickJob(otherTank(role)) : "Soak every set with the party." },
        { text: "Raise the party." },
        { text: "Nothing. It is the enrage." },
      ],
      why: ["Each tank soaks one set alone, with an invuln.", "The party soaks the last set.", "The real enrage is at 11:00."],
      rule: kickRule(role),
    })),
  ],
};
