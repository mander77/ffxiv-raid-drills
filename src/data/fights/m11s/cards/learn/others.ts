// The Learn cards of the mechanics with no folder of their own: Charybdistopia.

import { byJobType } from "../../../../../lib/roles";
import type { Question } from "../../../../../types";
import { P1 } from "../../timeline";
import { type LearnGroup, mq } from "./shared";

/** The answers of a player who does not heal about Charybdistopia: the tanks, melee and ranged. */
const CHARYB_DPS: Question = {
  prompt: "Charybdistopia goes off at 2:59. What does it do?",
  options: [
    { text: "Every player goes to 1 HP. Take no damage until the healers heal you.", correct: true },
    { text: "It kills the tank." },
    { text: "It is a Tank Buster." },
    { text: "Nothing happens." },
  ],
  why: ["The weapons start hitting at 3:15. Anyone still at 1 HP then dies.", "The healers heal the party before then."],
  rule: ["After Charybdistopia: take no damage until you are healed."],
};

export const CHARYBDISTOPIA: LearnGroup = {
  name: "Charybdistopia",
  cards: [
    mq("k-charyb", 10, P1, "2:59", (role) =>
      byJobType<Question>(role, {
        Healer: {
          prompt: "Charybdistopia goes off at 2:59. What does it do, and what is your job?",
          options: [
            { text: "Every player goes to 1 HP. Heal the party immediately, yourself too.", correct: true },
            { text: "It kills the tank. Raise them." },
            { text: "It is a Tank Buster. Shield the tank." },
            { text: "Nothing. Keep doing damage." },
          ],
          why: ["The weapons start hitting at 3:15. Anyone still at 1 HP then dies.", "Save strong heals for this part."],
          rule: ["After Charybdistopia: heal the party before the first weapon."],
        },
        Melee: CHARYB_DPS,
        Ranged: CHARYB_DPS,
        Tank: CHARYB_DPS,
      }),
    ),
  ],
};
