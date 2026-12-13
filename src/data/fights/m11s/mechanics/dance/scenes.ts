// Dance of Domination: the scene and its rule lines, with their text and what they draw.

import { standardAOEs } from "../../../../../lib/mechanics/genericAOEs";
import type { StepPart } from "../../../../../lib/mechanics/part";
import { stack } from "../../../../../lib/mechanics/stackSpread";
import { byJobType } from "../../../../../lib/roles";
import type { Drill, Overlay, Role } from "../../../../../types";
import { ATTACK } from "../../attacks";
import { DANCE_MELEE_RULE, DANCE_NORTH_RULE, DANCE_SUPPORT_RULE } from "../../rules";
import { bossmod } from "../../sources";
import { asLine, dancePairOf } from "../../spots";
import { DANCE_EXPLOSIONS, DANCE_LINES, DANCE_STACKS } from "./plan";

/** The pair step's part from the library, built once for each role: it has no random part, and
    working out a correct area takes a builder a moment. */
const PAIR_PARTS = new Map<Role, StepPart>();
function pairPart(role: Role): StepPart {
  let part = PAIR_PARTS.get(role);
  if (!part) {
    // The lines explode as the pairs land (Hurricane Explosion, 10 yalms wide).
    const lines = standardAOEs(ATTACK, { ability: bossmod("HurricaneExplosion"), at: DANCE_EXPLOSIONS });
    // Each pair shares its stack (Eye of the Hurricane), clear of the lines and of the other pairs.
    part = stack(ATTACK, { ability: bossmod("EyeOfTheHurricane"), role, stacks: DANCE_STACKS, min: 2, max: 2, also: lines.hits });
    PAIR_PARTS.set(role, part);
  }
  return part;
}

/** Practice's Dance of Domination: Pairs (m-dance). */
export const danceDrill: Drill["build"] = (role) => {
  return {
    setup: ["The seven hits are over. The lines are on the floor.", "Find the side with no outer line.", "That open side is new south."],
    ordered: true,
    boss: { x: 50, y: 50, f: null },
    overlays: DANCE_LINES.map((l): Overlay => ({ t: "lineaoe", ...l })),
    party: { role },
    steps: [
      {
        question: "Click your pair spot.",
        answer: [asLine(dancePairOf(role))],
        ...pairPart(role),
      },
    ],
    rule: [
      ...DANCE_NORTH_RULE,
      ...byJobType(role, { Healer: DANCE_SUPPORT_RULE, Melee: DANCE_MELEE_RULE, Ranged: DANCE_SUPPORT_RULE, Tank: DANCE_MELEE_RULE }),
    ],
  };
};
