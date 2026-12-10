// Where the player marks are drawn when players stand on top of each other: drawing only. When the
// whole party waits on one spot (a mechanic's pre-position), every mark sits on one point and the
// top one hides the rest. Here the marks that overlap slide apart a little, each its own way, so
// every player shows, like a stack in game. Spots, zones and scores never read these points.

import type { Point, Role } from "../types";
import { dist, polar } from "./geometry";
import { ROLE_NAMES } from "./party";

/** One player mark to draw: whose it is and where the player stands. A `fixed` mark (your own)
    stays where it is, and the others make room around it. */
export interface MarkSpot {
  who: Role;
  at: Point;
  fixed?: boolean;
}

/** Two marks closer than this slide apart, in arena units. The app's choice (owner, issue #486:
    marks that overlap by more than about half): a mark is 4.8 units across, so marks this far
    apart both show their names. Tight stacks (packAround) barely move, and the rest formation
    never does. */
export const SPREAD_APART = 3;
/** How far one mark may slide, in arena units. The app's choice: the radius of a stack's ring
    (stackedAt), so the whole party on one point looks the same as a stack, and does not step in
    or out when one turns into the other. */
export const SPREAD_MAX = 4;
/** How much each role's own way counts when two marks are close: on one point it alone says
    which way each mark goes, so the same pile always spreads the same way. */
const TIE = 0.5;

/** Each role's own way out, the same angles as a stack's ring (stackedAt). */
const wayOf = (who: Role): Point => polar(22.5 + 45 * ROLE_NAMES.indexOf(who), 1, [0, 0]);

/** How many times the marks make room: a mark that slides into a third one moves on from it in
    the next round. The app's choice: enough for a crowd of eight. */
const ROUNDS = 4;

/** Where to draw each mark, in the same order: a mark closer than SPREAD_APART to another slides
    away from it, half the gap each (all of it when the other one is fixed), at most SPREAD_MAX from
    where the player stands, in a few rounds. The slide shrinks to nothing as two marks reach
    SPREAD_APART, so a mark that walks past another never jumps. */
export function spreadMarks(marks: readonly MarkSpot[]): Point[] {
  let drawn = marks.map((m) => m.at);
  for (let round = 0; round < ROUNDS; round++) drawn = makeRoom(marks, drawn);
  return drawn;
}

/** One round of spreadMarks: each mark slides away from those it is drawn too close to. */
function makeRoom(marks: readonly MarkSpot[], drawn: readonly Point[]): Point[] {
  return marks.map((m, i) => {
    if (m.fixed) return m.at;
    const way = wayOf(m.who);
    let [x, y] = drawn[i];
    marks.forEach((o, k) => {
      if (k === i) return;
      const gap = SPREAD_APART - dist(drawn[i], drawn[k]);
      if (gap <= 0) return;
      // Away from the other mark; on one point, each role its own way.
      const other = wayOf(o.who);
      const vx = drawn[i][0] - drawn[k][0] + TIE * (way[0] - other[0]),
        vy = drawn[i][1] - drawn[k][1] + TIE * (way[1] - other[1]);
      const len = Math.hypot(vx, vy);
      if (len === 0) return;
      const push = o.fixed ? gap : gap / 2;
      x += (vx / len) * push;
      y += (vy / len) * push;
    });
    // Never more than SPREAD_MAX from where the player stands.
    const dx = x - m.at[0],
      dy = y - m.at[1];
    const len = Math.hypot(dx, dy);
    const scale = len > SPREAD_MAX ? SPREAD_MAX / len : 1;
    return [m.at[0] + dx * scale, m.at[1] + dy * scale];
  });
}
