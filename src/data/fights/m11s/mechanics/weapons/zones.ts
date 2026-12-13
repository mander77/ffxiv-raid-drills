// The boss's weapons: the correct area with a shape of its own, the scythe's party stack, and
// how far the zones the library's builders make reach (the scythe spot, the tornado baits).

import { angOf, CENTER, polar } from "../../../../../lib/geometry";
import type { Point, Zone } from "../../../../../types";
import { RAW_STACK_HALF } from "../../attacks";
import { SCYTHE_STACK_AT } from "./plan";

/** How far from the scythe spot a click still counts, before the safe ground cuts it down: the
    app's choice. */
export const SCYTHE_REACH = 5;

/** How far from its middle a click on a tornado bait spot still counts. The app's choice. */
export const TORNADO_BAIT_R = 6.5;
/** Raw Steel Trophy's scythe, for the six who share its cone: anywhere in the cone behind him, out
    of his hitbox. */
const STACK_EDGE = [-1, -0.5, 0, 0.5, 1].map((k) => 180 + k * RAW_STACK_HALF);
export const SCYTHE_STACK: Zone = {
  fn: (p) => {
    const v: Point = [p[0] - CENTER[0], p[1] - CENTER[1]],
      r = Math.hypot(v[0], v[1]);
    return r >= 11 && r <= 40 && Math.abs(angOf(v) - 180) <= RAW_STACK_HALF;
  },
  label: SCYTHE_STACK_AT,
  show: [{ poly: [...STACK_EDGE.map((a) => polar(a, 11)), ...[...STACK_EDGE].reverse().map((a) => polar(a, 34))] }],
};
