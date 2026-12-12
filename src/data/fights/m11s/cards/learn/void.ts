// The Learn cards of Void Stardust, Comet and Orbital Omen.

import { byJobType } from "../../../../../lib/roles";
import type { Question, Role } from "../../../../../types";
import {
  FAR_WEAPON_RULE,
  ORBITAL_RULE,
  VOID_2_SPREAD_RULE,
  VOID_2_START_RULE,
  VOID_LOOK_AHEAD,
  VOID_OPPOSITE,
  VOID_STACK_RULE,
} from "../../rules";
import { COMET_FIXED_LIST, cometFixed } from "../../spots";
import { P1, P2 } from "../../timeline";
import { type LearnGroup, mq } from "./shared";

/** Comet's spread for a healer or a ranged: any open spot. */
const OPEN_SPREAD_OPTIONS: Question["options"] = [
  { text: "Any open spot, away from the tanks and melee.", correct: true },
  { text: "The SW intercardinal, next to the boss." },
  { text: "Stay stacked with the party." },
  { text: "Under the boss." },
];
/** Comet's spread: your fixed spot for a tank or a melee, any open spot for the others. */
function cometOptions(role: Role): Question["options"] {
  const spot = cometFixed(role);
  return spot
    ? [
        { text: "Your fixed spot: " + spot + ", in max melee.", correct: true },
        { text: "Any open spot, away from the tanks and melee." },
        { text: "Stay stacked with the party." },
        { text: "Under the boss." },
      ]
    : OPEN_SPREAD_OPTIONS;
}

export const VOID_STARDUST: LearnGroup = {
  name: "Void Stardust",
  cards: [
    mq("k-void", 4, P1, "1:20", () => ({
      prompt: "Void Stardust starts. What do you do?",
      options: [
        {
          text: "Bait 3 puddles in max melee: start north of the boss, then drop each one just outside the last, clockwise. Then spread or stack.",
          correct: true,
        },
        { text: "Spread at max range and stand still." },
        { text: "Stack on the tank and do not move." },
        { text: "Bait 3 puddles far apart: north, then east, then south." },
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
      options: [
        { text: "A healer.", correct: true },
        { text: "The main tank." },
        { text: "A random DPS." },
        { text: "Every player has one." },
      ],
      why: [
        "Comet puts a spread marker on every player.",
        "Crushing Comet puts one Party Stack on a healer.",
        "If it is on you, do not run away from the party.",
      ],
      rule: ["Comet = spread.", "Crushing Comet = Party Stack on a healer."],
    })),
    mq("k-void-spread", 4.2, P1, "1:30", (role) => ({
      prompt: "Void Stardust ends with Comet, the spread. Where do you go?",
      options: cometOptions(role),
      why: [
        "The spread is free for all, except for the tanks and melee.",
        `Fixed spots for tanks and melee: ${COMET_FIXED_LIST}.`,
        "Healers and ranged find open ground, for example at a cardinal between those spots.",
      ],
      rule: ["Comet spread: healers and ranged take any open spot.", `${COMET_FIXED_LIST}.`],
    })),
    mq("k-void-sprint", 4.3, P1, "1:30", (role) => ({
      prompt:
        "Void Stardust ends with a spread, and the first weapon of the second set is a scythe on the far side of the arena. How does the party get there in time?",
      options: [
        {
          text:
            byJobType(role, {
              Healer: "Spread at any open spot as usual, then run.",
              Melee: "Spread at your fixed spot as usual, then run.",
              Ranged: "Spread at any open spot as usual, then run.",
              Tank: "Spread at your fixed spot as usual, then run.",
            }) + ` ${FAR_WEAPON_RULE}`,
          correct: true,
        },
        { text: "Spread anywhere, then wait for the boss to face the scythe." },
        { text: "Stay at the third puddle until the boss lands." },
        { text: "Mitigate it and stay put." },
      ],
      why: [
        "The second set of weapons is out during Void Stardust.",
        VOID_LOOK_AHEAD,
        "Stack or spread at the usual spots first, then run.",
        FAR_WEAPON_RULE,
      ],
      rule: [VOID_LOOK_AHEAD, FAR_WEAPON_RULE],
    })),
    mq("k-void-2-start", 5.9, P1, "1:50", () => ({
      prompt: "The third weapon of the second set went off. Void Stardust starts again. Where do you drop the first puddle?",
      options: [
        { text: "Directly behind the boss, in max melee, where he stands now.", correct: true },
        { text: "North of the boss, as in the first Void Stardust." },
        { text: "North of the middle of the arena, where the first one started." },
        { text: "Directly in front of the boss, in max melee." },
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
      options: [{ text: "Spread.", correct: true }, { text: "Stack again." }, { text: "Pair Stacks." }, { text: "A Tank Buster only." }],
      why: [VOID_OPPOSITE, "Tanks and melee take the first spread's spots, turned with the boss."],
      rule: [VOID_OPPOSITE, ...VOID_2_SPREAD_RULE],
    })),
    mq("k-void-2-stack", 6.1, P1, "1:56", () => ({
      prompt: "The first Void Stardust ended with a SPREAD. How does the second one end?",
      options: [
        { text: "Party Stack on a healer.", correct: true },
        { text: "Spread again." },
        { text: "Pair Stacks." },
        { text: "A Tank Buster only." },
      ],
      why: [VOID_OPPOSITE, VOID_STACK_RULE],
      rule: [VOID_OPPOSITE, VOID_STACK_RULE],
    })),
  ],
};

export const ORBITAL_OMEN: LearnGroup = {
  name: "Orbital Omen",
  cards: [
    mq("k-orbital", 15, P2, "4:26", () => ({
      prompt: "Orbital Omen with Fire and Fury. Where are you safe from Fire and Fury?",
      options: [
        { text: "At the boss's sides. It hits his front and back.", correct: true },
        { text: "Directly behind the boss." },
        { text: "Directly in front of the boss." },
        { text: "Anywhere far away." },
      ],
      why: ["The main tank points the boss north.", "Fire and Fury cleaves front and back, so the sides are safe."],
      rule: ["Fire and Fury: stand at the sides."],
    })),
    mq("k-orbital-move", 15.1, P2, "4:35", () => ({
      prompt: "Orbital Omen lines: how does Hector's dodge work?",
      options: [
        {
          text: "Stay under the boss, at his side. Before each set of lines, cross under the boss to the middle square those lines miss.",
          correct: true,
        },
        { text: "Run to the arena edge and wait it out." },
        { text: "Stand in front of the boss and do not move." },
        { text: "Stand behind the boss for the whole mechanic." },
      ],
      why: [
        "Start where the #2 lines cross.",
        "After the #1 lines and Fire and Fury: cross to the opposite middle square for #2.",
        "After #2: cross back. That column is done, and #3 and #4 miss it.",
      ],
      rule: ORBITAL_RULE,
    })),
  ],
};
