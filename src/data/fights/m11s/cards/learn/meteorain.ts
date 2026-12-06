// The Learn cards of Great Wall of Fire and Meteorain.

import { isTank, otherLightParty, partyOf } from "../../../../../lib/party";
import { byRole } from "../../../../../lib/slots";
import type { Question } from "../../../../../types";
import { TRAIL_DELAY } from "../../attacks";
import { LAST_TETHER_RULE, MELEE_METEOR_RULE, METEOR_ORDER_RULE, RANGED_METEOR_RULE, TRIPLE_RULE } from "../../rules";
import { METEOR_DROP, meteorDropOf, spotOf } from "../../spots";
import { P2 } from "../../timeline";
import { type LearnGroup, mq } from "./shared";

/** A meteor drop answer: "Drop it NE, in max melee." */
const dropIt = (spot: string): string => "Drop it " + spot + ".";

export const WALL_OF_FIRE: LearnGroup = {
  name: "Wall of Fire",
  cards: [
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
  ],
};

export const METEORAIN: LearnGroup = {
  name: "Meteorain",
  cards: [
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
      if (isTank(s))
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
  ],
};
