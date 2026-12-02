// The rest formation: where every player stands between mechanics, around the boss. Practice
// starts a mechanic from it when the mechanic has no start of its own, and in the full fight
// every runner (you and the others) goes to it in a quiet stretch.

import type { Boss, Fight, Point, Reach, SlotName } from "../types";
import { polar } from "./geometry";
import { bossAfter } from "./scene";

/** How far apart two neighbours in the rest formation stand, in arena units. The app's choice,
    as far as the players in a stack stand from its middle: a mark is a 4.8-unit square, so even
    when the boss faces a diagonal and the rows stand corner to corner, the marks overlap only a
    little, and each one shows. The two rows still fit in his max melee. */
const NEIGHBOUR = 6;

/** The rest formation. The owner's choice, the way the static waits between mechanics: the
    tanks in front of the boss, side by side, and the six others collapsed on his back in max
    melee, in two rows of three (light party 1 on his left, the healers in the middle). Each spot
    is [side, row]: side in steps of NEIGHBOUR to the boss's right, row 0 in front of him, row 1
    behind him and nearer to him, row 2 behind that. */
const REST: Record<SlotName, [side: number, row: 0 | 1 | 2]> = {
  MT: [-0.5, 0],
  OT: [0.5, 0],
  M1: [-1, 1],
  H1: [0, 1],
  M2: [1, 1],
  R1: [-1, 2],
  H2: [0, 2],
  R2: [1, 2],
};

/** Where player `who` rests around a boss at (x, y), facing f (north when he faces no way). Every
    row stands in his max melee, between his hitbox and his melee range (`reach`). The formation
    turns with him. */
export function restSpot(who: SlotName, boss: Pick<Boss, "x" | "y" | "f">, reach: Reach): Point {
  const [side, row] = REST[who];
  // The middle of his max melee band. The two rows behind him stand one on each side of it.
  const mid = (reach.hitbox + reach.melee) / 2;
  const out = row === 0 ? mid : row === 1 ? mid - NEIGHBOUR / 2 : mid + NEIGHBOUR / 2;
  const f = boss.f ?? 0;
  const line = polar(row === 0 ? f : f + 180, out, [boss.x, boss.y]);
  return polar(f + 90, side * NEIGHBOUR, line);
}

/** Where a runner rests at fight time t, and `since` when it can go there: the boss's last move
    by then, or the end of the Arena Split when he moved during it. */
export type RestAt = (t: number) => { p: Point; since: number };

/** Where player `who` rests in the full fight at time t: their spot of the rest formation around
    the boss, where he stands between mechanics (bossAfter). It moves when he does. While the
    arena is split, the formation stands in the gap between the platforms, so nobody goes to it
    until the arena joins again. */
export const restOf =
  (f: Fight, who: SlotName): RestAt =>
  (t) => {
    const b = bossAfter(f, t);
    const split = f.platforms?.split;
    const during = split !== undefined && b.since >= split[0] && b.since < split[1];
    return { p: restSpot(who, b.boss, f.reach), since: during ? split[1] : b.since };
  };
