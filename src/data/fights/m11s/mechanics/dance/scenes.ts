// Dance of Domination: the scene and its rule lines, with their text and what they draw.

import { byJobType } from "../../../../../lib/roles";
import type { Drill, Overlay } from "../../../../../types";
import { eyeOfTheHurricane, hurricaneLine } from "../../attacks";
import { DANCE_NORTH_RULE } from "../../rules";
import { asLine, dancePairOf } from "../../spots";
import { DANCE_LINES, DANCE_PAIRS, danceParty, danceSupport } from "./plan";
import { dancePairZone } from "./zones";

/** Dance of Domination's rule: the pairs of your job type's kind (wtfdig). */
const DANCE_SUPPORT_RULE = ["H1 and R1: relative SW.", "H2 and R2: relative SE."];
const DANCE_MELEE_RULE = ["MT and M1: relative west, the inner spot.", "OT and M2: relative east, the inner spot."];

/** Practice's Dance of Domination: Pairs (m-dance). */
export const danceDrill: Drill["build"] = (role) => ({
  setup: ["The seven hits are over. The lines are on the floor.", "Find the side with no outer line.", "That open side is new south."],
  ordered: true,
  boss: { x: 50, y: 50, f: null },
  overlays: DANCE_LINES.map((l): Overlay => ({ t: "lineaoe", ...l })),
  party: { role },
  steps: [
    {
      question: "Click your pair spot.",
      zone: dancePairZone(DANCE_PAIRS[danceSupport(role)]),
      party: danceParty(role),
      answer: [asLine(dancePairOf(role))],
      // The lines explode as the pairs land (Hurricane Explosion, 10 yalms wide), and the pair
      // shares its stack where it stands.
      reveal: DANCE_LINES.map((l) => hurricaneLine([l.x, l.y], [l.x2, l.y2])),
      revealOnSpot: (p) => [eyeOfTheHurricane(p)],
    },
  ],
  rule: [
    ...DANCE_NORTH_RULE,
    ...byJobType(role, { Healer: DANCE_SUPPORT_RULE, Melee: DANCE_MELEE_RULE, Ranged: DANCE_SUPPORT_RULE, Tank: DANCE_MELEE_RULE }),
  ],
});
