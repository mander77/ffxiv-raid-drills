// Meteorain's Fatality tethers: the MT takes the tether to the northern rock and the OT the
// southern one, wherever the portals are, and each tank stands on their own tether clear of the
// party, the rocks and the boss (the owner, 2026-12-04).
import { assert, test } from "vitest";
import { HITBOX, meteorHit, rockExplosion } from "../../../../src/data/fights/m11s/attacks";
import { lineThrough, METEOR_ROCKS } from "../../../../src/data/fights/m11s/mechanics/meteorain";
import { TANK_CLEAR } from "../../../../src/data/fights/m11s/mechanics/meteorain/plan";
import { setTethers } from "../../../../src/data/fights/m11s/mechanics/meteorain/scenes";
import { attackHits, dist, takeTetherEnd } from "../../../../src/lib/geometry";
import { withSeed } from "../../../../src/lib/random";
import type { Overlay, Point } from "../../../../src/types";

const R = METEOR_ROCKS;
/** For each set: its two rocks (north, then south), its Line Stack, its meteors as they land, the
    rocks that explode then, and the rocks that stay whole. */
const SETS = {
  2: { rocks: [R.ne, R.sw], stack: 45, drops: [R.nw, R.sw2], blasts: [R.ne], whole: [R.sw] },
  3: { rocks: [R.nw, R.sw2], stack: 315, drops: [R.sw3, R.ne2], blasts: [R.ne, R.nw], whole: [R.sw, R.sw2] },
  4: { rocks: [R.ne2, R.sw3], stack: 45, drops: [], blasts: [R.nw, R.ne2], whole: [R.sw, R.sw2, R.sw3] },
} as const;
/** How many seeds each set is rolled with: enough for every pair of portals. */
const SEEDS = 120;

test("the MT takes the tether to the northern rock and the OT the southern one, from any portal", () => {
  for (const set of [2, 3, 4] as const) {
    const portals = new Set<string>();
    for (let seed = 0; seed < SEEDS; seed++) {
      const t = withSeed(`seed${seed}`, () => setTethers(set));
      assert.deepEqual(t.lines.MT.rock, SETS[set].rocks[0], `set ${set}: MT's rock`);
      assert.deepEqual(t.lines.OT.rock, SETS[set].rocks[1], `set ${set}: OT's rock`);
      portals.add(`${t.lines.MT.portal} ${t.lines.OT.portal}`);
    }
    // Two different cardinals of four, in order: twelve pairs.
    assert.equal(portals.size, 12, `set ${set}: every pair of portals comes up`);
  }
});

test("each tank stands on their own tether, clear of the Line Stack, the meteors, the rocks and the boss", () => {
  for (const set of [2, 3, 4] as const) {
    const s = SETS[set];
    const attacks: Overlay[] = [lineThrough(s.stack), ...s.drops.map(meteorHit), ...s.blasts.map(rockExplosion)];
    for (let seed = 0; seed < SEEDS; seed++) {
      const t = withSeed(`seed${seed}`, () => setTethers(set));
      for (const take of t.takes) {
        const tank = take.by as "MT" | "OT",
          at: Point = t.tanks[tank],
          name = `set ${set} seed ${seed}: ${tank} at ${at}`;
        assert.deepEqual(takeTetherEnd(take, at), at, `${name} stands on their tether`);
        for (const a of attacks) assert.isFalse(attackHits(a, at), `${name} is clear of ${JSON.stringify(a)}`);
        for (const rock of s.whole) assert.isAtLeast(dist(at, rock), 6, `${name} keeps room from the rock at ${rock}`);
        assert.isAtLeast(dist(at, [50, 50]), HITBOX + TANK_CLEAR, `${name} is out from under the boss`);
      }
    }
  }
});
