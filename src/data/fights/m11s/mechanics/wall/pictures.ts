// The Learn picture of Great Wall of Fire.
import { CENTER } from "../../../../../lib/geometry";
import { circle, cluster, mark, NONTANK, ring, say, show, target } from "../../../../../lib/picture";
import { byJobType } from "../../../../../lib/slots";
import type { Overlay, Picture, Point, SlotName } from "../../../../../types";
import { WALL_SECOND_FACING, WALL_SPOTS, wallOfFire } from "../../attacks";
import { proteans, RAIDWIDE, stackHit } from "../../pictures/helpers";
import { BOSS } from "../shared";
import { WALL_INVULN_TANKS } from "./plan";

/** These Learn pictures, by card id. */
export const WALL_PICTURES: Partial<Record<string, (s: SlotName) => Picture>> = {
  // The first time, as the drill has it: the MT in front on the north line with an invuln, a
  // little east of its middle so waymark A stays readable (still inside the line), and the OT
  // waiting off both lines.
  "k-gwof": (s) => {
    const lines: Overlay[] = [wallOfFire(CENTER, 0), wallOfFire(CENTER, WALL_SECOND_FACING)],
      mt: Point = [56, 50 - WALL_SPOTS.front],
      ot = WALL_INVULN_TANKS[0].OT,
      stack = cluster([30, 66], NONTANK, 3);
    const spread = ring(NONTANK, 26, 60, 48),
      tankMarks = [mark(mt[0], mt[1], "MT", "T"), mark(ot[0], ot[1], "OT", "T")];
    return {
      overlays: tankMarks,
      boss: BOSS,
      after: [...lines, say("2 TANK BUSTERS", 8)],
      answer: [circle(mt, 7)],
      note: byJobType(s, {
        Healer: "The first time, MT takes both with an invuln (green). Heal the MT.",
        Melee: "The tanks take it (green). The first time, MT invulns both.",
        Ranged: "The tanks take it (green). The first time, MT invulns both.",
        Tank: "The first time, MT takes both with an invuln (green).",
      }),
      options: [
        show([...lines, say("2 TANK BUSTERS", 8)], [circle(mt, 7)]),
        show([RAIDWIDE, say("RAIDWIDE", 8)]),
        show([stackHit(stack), ...stack, target([30, 66]), say("STACK ON A HEALER", 94)]),
        show([...proteans(CENTER, [...tankMarks, ...spread]), ...spread]),
      ],
    };
  },
};
