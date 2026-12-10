// The Learn cards of Dance of Domination.

import { otherLightParty, partyOf, roleName } from "../../../../../lib/party";
import { byJobType } from "../../../../../lib/roles";
import { DANCE_NORTH_RULE } from "../../rules";
import { asLine, dancePairOf } from "../../spots";
import { P1 } from "../../timeline";
import { type LearnGroup, mq } from "./shared";

export const DANCE: LearnGroup = {
  name: "Dance",
  cards: [
    mq("k-dance", 8, P1, "2:15", (role) => ({
      prompt: "Dance of Domination Trophy: what does it do to the party?",
      options: [
        { t: "Seven raidwide hits, and the last one is the biggest. Then Pair Stacks.", correct: true },
        { t: "One big Tank Buster." },
        { t: "It sets every player to 1 HP." },
        { t: "Nothing. It only draws lines." },
      ],
      why: [
        "The hits land from 2:21 to 2:26.",
        byJobType(role, {
          Healer: "It is also a burst window for your DPS, so mitigation and heals matter here.",
          Melee: "It is also your burst window, so mitigate and keep hitting.",
          Ranged: "It is also your burst window, so mitigate and keep hitting.",
          Tank: "It is also a burst window, so mitigate and keep hitting.",
        }),
      ],
      rule: ["Mitigate Dance of Domination.", ...byJobType(role, { Healer: ["Heal through it."], Melee: [], Ranged: [], Tank: [] })],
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
    mq("k-dance-pair", 8.1, P1, "2:31", (role) => ({
      prompt: "Dance of Domination pairs. Where do you go?",
      options: [
        { t: asLine(dancePairOf(role)), correct: true },
        // The other light party's spot: the mirror image.
        { t: asLine(dancePairOf(otherLightParty(role))) },
        // Another job type's spot in your light party.
        {
          t: byJobType(role, {
            Healer: "Relative east, in max melee, with a tank.",
            Melee: asLine(dancePairOf(roleName({ lp: partyOf(role).lp, jobType: "Healer" }))),
            Ranged: asLine(dancePairOf(roleName({ lp: partyOf(role).lp, jobType: "Melee" }))),
            Tank: asLine(dancePairOf(roleName({ lp: partyOf(role).lp, jobType: "Ranged" }))),
          }),
        },
        { t: "In the middle, with the party." },
      ],
      why: [
        "Two safe spots are by the inner waymarks, and two are farther out.",
        byJobType(role, {
          Healer: "Healers and ranged take the outside spots.",
          Melee: "Tanks and melee take the inner spots.",
          Ranged: "Healers and ranged take the outside spots.",
          Tank: "Tanks and melee take the inner spots.",
        }),
      ],
      rule: byJobType(role, {
        Healer: ["H1 and R1: relative SW.", "H2 and R2: relative SE."],
        Ranged: ["H1 and R1: relative SW.", "H2 and R2: relative SE."],
        Tank: ["MT and M1: relative west, the inner spot.", "OT and M2: relative east, the inner spot."],
        Melee: ["MT and M1: relative west, the inner spot.", "OT and M2: relative east, the inner spot."],
      }),
    })),
  ],
};
