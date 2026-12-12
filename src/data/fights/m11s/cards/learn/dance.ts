// The Learn cards of Dance of Domination.

import { otherLightParty, partyOf, roleName } from "../../../../../lib/party";
import { byJobType } from "../../../../../lib/roles";
import { DANCE_MELEE_RULE, DANCE_NORTH_RULE, DANCE_SUPPORT_RULE } from "../../rules";
import { asLine, dancePairOf } from "../../spots";
import { P1 } from "../../timeline";
import { type LearnGroup, mq } from "./shared";

export const DANCE: LearnGroup = {
  name: "Dance",
  cards: [
    mq("k-dance", 8, P1, "2:15", (role) => ({
      prompt: "Dance of Domination Trophy: what does it do to the party?",
      options: [
        { text: "Seven raidwide hits, and the last one is the biggest. Then Pair Stacks.", correct: true },
        { text: "One big Tank Buster." },
        { text: "It sets every player to 1 HP." },
        { text: "Nothing. It only draws lines." },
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
        { text: "The open side, with no outer line, is new south. New north is across from it.", correct: true },
        { text: "New north is always true north." },
        { text: "New north is where the boss faces." },
        { text: "New north is the side with two outer lines." },
      ],
      why: ["The pattern turns every pull, so you read it from the floor.", "Your pair spot is fixed relative to new north."],
      rule: DANCE_NORTH_RULE,
    })),
    mq("k-dance-pair", 8.1, P1, "2:31", (role) => ({
      prompt: "Dance of Domination pairs. Where do you go?",
      options: [
        { text: asLine(dancePairOf(role)), correct: true },
        // The other light party's spot: the mirror image.
        { text: asLine(dancePairOf(otherLightParty(role))) },
        // Another job type's spot in your light party.
        {
          text: byJobType(role, {
            Healer: "Relative east, in max melee, with a tank.",
            Melee: asLine(dancePairOf(roleName({ lp: partyOf(role).lp, jobType: "Healer" }))),
            Ranged: asLine(dancePairOf(roleName({ lp: partyOf(role).lp, jobType: "Melee" }))),
            Tank: asLine(dancePairOf(roleName({ lp: partyOf(role).lp, jobType: "Ranged" }))),
          }),
        },
        { text: "In the middle, with the party." },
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
        Healer: DANCE_SUPPORT_RULE,
        Ranged: DANCE_SUPPORT_RULE,
        Tank: DANCE_MELEE_RULE,
        Melee: DANCE_MELEE_RULE,
      }),
    })),
  ],
};
