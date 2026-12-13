// Dance of Domination: the cuts in the floor, the pair spots, and who stacks on each.

import { angOf } from "../../../../../lib/geometry";
import type { Placed } from "../../../../../lib/mechanics/part";
import type { Stack } from "../../../../../lib/mechanics/stackSpread";
import type { Point } from "../../../../../types";

/* Dance of Domination, with the open side south: the cuts in the floor, and the four pair spots
   from wtfdig (Toxic), all clear of the 10-yalm Hurricane Explosion lines along the cuts. */
export const DANCE_LINES = [
  { x: 0, y: 12, x2: 100, y2: 12 },
  { x: 12, y: 0, x2: 12, y2: 100 },
  { x: 88, y: 0, x2: 88, y2: 100 },
  { x: 0, y: 0, x2: 100, y2: 100 },
  { x: 100, y: 0, x2: 0, y2: 100 },
  { x: 50, y: 0, x2: 50, y2: 100 },
];
export const DANCE_PAIRS: Record<string, Point> = { MT: [27.5, 50], OT: [72.5, 50], H1: [31.5, 93.5], H2: [68.5, 93.5] };

/** Where each Hurricane Explosion goes off: from the start of its cut, along the cut. */
export const DANCE_EXPLOSIONS: readonly Placed[] = DANCE_LINES.map((l) => ({ at: [l.x, l.y], facing: angOf([l.x2 - l.x, l.y2 - l.y]) }));

/** The four pair stacks of wtfdig (Eye of the Hurricane): the support on its spot and the DPS
    beside them. */
export const DANCE_STACKS: readonly Stack[] = [
  { at: DANCE_PAIRS.MT, players: ["MT", "M1"], on: "MT" },
  { at: DANCE_PAIRS.OT, players: ["OT", "M2"], on: "OT" },
  { at: DANCE_PAIRS.H1, players: ["H1", "R1"], on: "H1" },
  { at: DANCE_PAIRS.H2, players: ["H2", "R2"], on: "H2" },
];
