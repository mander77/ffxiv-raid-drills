// Dance of Domination: the scene and its rule lines, with their text and what they draw.

import { byRole, bySlot } from "../../../../../lib/slots";
import type { Drill, Overlay } from "../../../../../types";
import { eyeOfTheHurricane, hurricaneLine } from "../../attacks";
import { DANCE_NORTH_RULE } from "../../rules";
import { DANCE_LINES, DANCE_PAIRS, danceParty, danceSupport } from "./plan";
import { dancePairZone } from "./zones";

/** Dance of Domination's rule: the pairs of your role's kind (wtfdig). */
export const DANCE_SUPPORT_RULE = ["H1 and R1: relative SW.", "H2 and R2: relative SE."];
export const DANCE_MELEE_RULE = ["MT and M1: relative west, the inner spot.", "OT and M2: relative east, the inner spot."];

/** Practice's Dance of Domination: Pairs (m-dance). */
export const danceDrill: Drill["build"] = (s) => ({
  setup: ["The seven hits are over. The lines are on the floor.", "Find the side with no outer line.", "That open side is new south."],
  ordered: true,
  boss: { x: 50, y: 50, f: null },
  overlays: DANCE_LINES.map((l): Overlay => ({ t: "lineaoe", ...l })),
  party: { slot: s },
  steps: [
    {
      q: "Click your pair spot.",
      z: dancePairZone(DANCE_PAIRS[danceSupport(s)]),
      party: danceParty(s),
      a: bySlot(s, {
        H1: ["Relative SW, the outer spot, with R1."],
        H2: ["Relative SE, the outer spot, with R2."],
        M1: ["Relative west, the inner spot, with MT."],
        M2: ["Relative east, the inner spot, with OT."],
        R1: ["Relative SW, the outer spot, with H1."],
        R2: ["Relative SE, the outer spot, with H2."],
        MT: ["Relative west, the inner spot, with M1."],
        OT: ["Relative east, the inner spot, with M2."],
      }),
      // The lines explode as the pairs land (Hurricane Explosion, 10 yalms wide), and the pair
      // shares its stack where it stands.
      reveal: DANCE_LINES.map((l) => hurricaneLine([l.x, l.y], [l.x2, l.y2])),
      revealAt: (p) => [eyeOfTheHurricane(p)],
    },
  ],
  rule: [
    ...DANCE_NORTH_RULE,
    ...byRole(s, { Healer: DANCE_SUPPORT_RULE, Melee: DANCE_MELEE_RULE, Ranged: DANCE_SUPPORT_RULE, Tank: DANCE_MELEE_RULE }),
  ],
});
