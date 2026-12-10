// M11S drills of mechanics/dance/: Dance of Domination.
import { assert, test } from "vitest";
import { ATTACK } from "../../../../../src/data/fights/m11s/attacks";
import { drillById } from "../../../../../src/data/fights/m11s/drills";
import { DANCE_LINES, DANCE_PAIRS } from "../../../../../src/data/fights/m11s/mechanics/dance";
import { bossmod } from "../../../../../src/data/fights/m11s/sources";
import { partyOf, READY_ROLES } from "../../../../../src/lib/party";
import type { Point, Role } from "../../../../../src/types";
import { zoneOf } from "../../../../zones";

test("Dance of Domination: every pair spot is clear of the 10-yalm Hurricane Explosion lines", () => {
  // Distance from p to the line through a and b.
  const off = (p: Point, a: Point, b: Point): number =>
    Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / Math.hypot(b[0] - a[0], b[1] - a[1]);
  for (const [who, c] of Object.entries(DANCE_PAIRS))
    for (const l of DANCE_LINES) {
      const d = off(c, [l.x, l.y], [l.x2, l.y2]);
      // Out of half the line's width (12.5). H1 and H2 also have room for the drill's 5-unit answer circle.
      assert.isAbove(d, 12.5 + (who[0] === "H" ? 5 : 0), `${who} is too close to the line from ${l.x},${l.y}`);
    }
  // The H1 and H2 answers are those spots, and a ranged pairs on its healer's. A melee pairs on its
  // tank's spot, with a smaller circle: that spot is close to two lines.
  const drill = drillById("m-dance");
  const SUPPORT_OF: Partial<Record<Role, Role>> = { M1: "MT", M2: "OT", R1: "H1", R2: "H2" };
  for (const role of READY_ROLES) {
    const z = zoneOf(drill.build(role, null).steps[0].zone);
    if (!("c" in z)) throw new Error("a pair spot is a circle");
    assert.deepEqual(z.c, DANCE_PAIRS[SUPPORT_OF[role] ?? role], role);
    if (partyOf(role).jobType === "Healer" || partyOf(role).jobType === "Ranged") assert.equal(z.r, 5, role);
    else assert.isAtLeast(z.r, 2.5, role);
  }
  // The pair shares the 6-yalm Eye of the Hurricane stack where it stands.
  const at: Point = [30, 90];
  for (const role of READY_ROLES)
    assert.deepEqual(drill.build(role, null).steps[0].revealOnSpot?.(at), [ATTACK.circle(at, bossmod("EyeOfTheHurricane").range)]);
});
