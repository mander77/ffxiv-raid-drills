// Great Wall of Fire: the correct areas: where a tank steps off the second line.

import { fullCircle, rayArea, type Stretch } from "../../../../../lib/areas";
import { angOf, CENTER, DEG, dist, polar } from "../../../../../lib/geometry";
import type { Point, Zone } from "../../../../../types";
import { HITBOX, MELEE_R, WALL_SECOND_FACING } from "../../attacks";
import { bossmod } from "../../sources";

/** After the second Great Wall of Fire: anywhere in max melee out of its line, which runs from
    the boss toward NE and leaves a fire trail (half its width each side of the line). */
export const WALL_STEP_OFF: Zone = (() => {
  const half = (bossmod("WallExplosion").width * 2.5) / 2,
    off = (deg: number): number => ((deg - WALL_SECOND_FACING + 540) % 360) - 180;
  const part = (deg: number): Stretch | null => {
    const a = off(deg) * DEG,
      lo = Math.abs(off(deg)) >= 90 ? HITBOX : Math.max(HITBOX, half / Math.abs(Math.sin(a)) + 0.01);
    return lo < MELEE_R ? [lo, MELEE_R] : null;
  };
  const fn = (p: Point): boolean => {
    const r = dist(p, CENTER),
      f = part(angOf([p[0] - CENTER[0], p[1] - CENTER[1]]));
    return f !== null && r >= f[0] && r <= f[1];
  };
  const from = fullCircle().find((d) => !part(d)) ?? 0;
  return { fn, label: polar(315, 17), show: rayArea(CENTER, fullCircle(from), part) };
})();
