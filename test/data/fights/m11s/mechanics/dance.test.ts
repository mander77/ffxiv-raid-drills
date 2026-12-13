// M11S drills of mechanics/dance/: Dance of Domination.
import { assert, test } from "vitest";
import { ATTACK } from "../../../../../src/data/fights/m11s/attacks";
import { drillById } from "../../../../../src/data/fights/m11s/drills";
import { DANCE_LINES, DANCE_PAIRS } from "../../../../../src/data/fights/m11s/mechanics/dance";
import { bossmod } from "../../../../../src/data/fights/m11s/sources";
import { attackHits } from "../../../../../src/lib/geometry";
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
  // tank's spot. The stack builder makes each correct area: the ground around the pair spot that
  // every line and every other pair's stack misses.
  const drill = drillById("m-dance");
  const SUPPORT_OF: Partial<Record<Role, Role>> = { M1: "MT", M2: "OT", R1: "H1", R2: "H2" };
  for (const role of READY_ROLES) {
    const step = drill.build(role, null).steps[0];
    const z = zoneOf(step.zone);
    if (!("fn" in z)) throw new Error("a pair spot's area is a rule zone");
    const spot = DANCE_PAIRS[SUPPORT_OF[role] ?? role];
    assert.deepEqual(z.label, spot, role);
    assert.isTrue(z.fn(spot), `${role}: the pair spot is correct`);
    // The inner spots sit close to two lines: 2.5 units to each side still count, and 4 toward the wall is in its line.
    for (const [dx, dy] of [
      [2.5, 0],
      [-2.5, 0],
      [0, 2.5],
      [0, -2.5],
    ])
      assert.isTrue(z.fn([spot[0] + dx, spot[1] + dy]), role);
    if (partyOf(role).jobType === "Tank" || partyOf(role).jobType === "Melee")
      assert.isFalse(z.fn([spot[0] + (spot[0] < 50 ? -4 : 4), spot[1]]), role);
    // No correct point is in a line, on a grid over the whole floor.
    for (let x = 0; x <= 100; x += 2)
      for (let y = 0; y <= 100; y += 2)
        if (z.fn([x, y])) for (const o of step.hits ?? []) assert.isFalse(attackHits(o, [x, y]), `${role} at ${x},${y}`);
    assert.lengthOf(step.hits ?? [], DANCE_LINES.length + 3, role);
  }
  // The pair shares the 6-yalm Eye of the Hurricane stack where it stands.
  const at: Point = [30, 90];
  for (const role of READY_ROLES)
    assert.deepEqual(drill.build(role, null).steps[0].revealOnSpot?.(at), [ATTACK.circle(at, bossmod("EyeOfTheHurricane").range)]);
});
