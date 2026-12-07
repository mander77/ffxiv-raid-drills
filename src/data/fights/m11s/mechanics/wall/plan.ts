// Great Wall of Fire: where each tank stands at each step, the first time (with the MT's invuln)
// and the second time (shared).

import { polar } from "../../../../../lib/geometry";
import type { Point } from "../../../../../types";
import { WALL_SECOND_FACING, WALL_SPOTS } from "../../attacks";

/* Great Wall of Fire: two line busters the tanks share, one in front and one behind on the line
   (BossMod Firewall, a wild charge). The first goes north with the MT in front, the second 45
   degrees clockwise with the OT in front (the owner, 2026-11-29). Each line leaves a fire trail
   that goes off a few seconds later (WallExplosion). */
/** Where each tank stands at each step of Great Wall of Fire: in front and behind on the first line
    (north, MT in front), then on the second (45 degrees clockwise, OT in front), then off the line,
    back to his front (the owner, 2026-11-29). */
export const WALL_TANKS: ReadonlyArray<Record<"MT" | "OT", Point>> = [
  { MT: polar(0, WALL_SPOTS.front), OT: polar(0, WALL_SPOTS.back) },
  { MT: polar(WALL_SECOND_FACING, WALL_SPOTS.back), OT: polar(WALL_SECOND_FACING, WALL_SPOTS.front) },
  { MT: polar(330, 17), OT: polar(300, 17) },
];
/** The first Great Wall of Fire: the MT takes both hits alone with an invuln, which lasts long
    enough for both. The MT stands in front on each line (north, then 45 degrees clockwise), then
    steps off. The OT waits in front of the boss, off both lines and their fire trails, at the spot
    the shared version steps off to (the owner, 2026-12-04). The second Great Wall of Fire is never
    invulned (WALL_TANKS): the invuln must be back for Heartbreak Kick. */
export const WALL_INVULN_TANKS: ReadonlyArray<Record<"MT" | "OT", Point>> = [
  { MT: polar(0, WALL_SPOTS.front), OT: WALL_TANKS[2].OT },
  { MT: polar(WALL_SECOND_FACING, WALL_SPOTS.front), OT: WALL_TANKS[2].OT },
  WALL_TANKS[2],
];
