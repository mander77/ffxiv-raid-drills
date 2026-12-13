// The Learn cards of Great Wall of Fire.

import { byJobType } from "../../../../../lib/roles";
import { TRAIL_DELAY } from "../../attacks";
import { P2 } from "../../timeline";
import { type LearnGroup, mq } from "./shared";

export const WALL_OF_FIRE: LearnGroup = {
  name: "Wall of Fire",
  cards: [
    mq("k-gwof", 14, P2, "4:13", (role) => ({
      prompt: "Great Wall of Fire: what is it, and what is your job?",
      options: [
        {
          text: byJobType(role, {
            Healer: "Two Wild Charges. The first time, MT invulns both. Heal the tanks and stay out of the fire trails.",
            Melee: "Two Wild Charges on the tanks. Stay out of the fire trail it leaves.",
            Ranged: "Two Wild Charges on the tanks. Stay out of the fire trail it leaves.",
            Tank: "Two Wild Charges. The first time, MT invulns both. The second time, the tanks share each.",
          }),
          correct: true,
        },
        { text: "A raidwide. Mitigate it." },
        { text: "A Party Stack on a healer." },
        { text: "Proteans on every player." },
      ],
      why: [
        "First time: MT invulns both hits. OT waits off the lines.",
        "Second time: the tanks share each hit, with no invuln.",
        "The invuln must be back for Heartbreak Kick.",
        `Each fire trail goes off about ${TRAIL_DELAY} seconds later.`,
        "Stay out of it.",
      ],
      rule: [
        "Great Wall of Fire = two Wild Charges on the tanks.",
        byJobType(role, {
          Healer: "First time, heal the MT. Second time, heal both tanks.",
          Melee: "Stay out of the fire trail.",
          Ranged: "Stay out of the fire trail.",
          Tank: "First time: MT invulns both. Second time: share them, no invuln.",
        }),
      ],
    })),
  ],
};
