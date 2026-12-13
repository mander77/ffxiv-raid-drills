import { assert, test } from "vitest";
import { CENTER, inZone } from "../../../src/lib/geometry";
import { genericAOEs, groupedAOEs, standardAOEs } from "../../../src/lib/mechanics/genericAOEs";
import { ABILITY, ATTACK } from "../../fixtures/testFight/library";

test("standardAOEs: one ability at each place; with no spot, the zone is all the floor they miss", () => {
  const part = standardAOEs(ATTACK, { ability: ABILITY.cleave, at: [{ at: CENTER, facing: 0 }] });
  assert.equal(part.reveal.length, 1);
  assert.deepEqual(part.hits, part.reveal, "every attack is shown, and every one must miss you");
  assert.isTrue(inZone([10, 90], part.zone));
  assert.isTrue(inZone([90, 60], part.zone));
  assert.isFalse(inZone([50, 30], part.zone));
});

test("standardAOEs: only the first `count` of a staggered set go off", () => {
  const at = [{ at: [20, 20] as const }, { at: [80, 80] as const }];
  const part = standardAOEs(ATTACK, { ability: ABILITY.middle, at, count: 1 });
  assert.deepEqual(part.hits, [{ t: "aoe", x: 20, y: 20, r: 10 }]);
  assert.isTrue(inZone([80, 80], part.zone));
});

test("genericAOEs: with a spot, the zone is the open ground around it, up to the reach", () => {
  const part = genericAOEs(ATTACK, { aoes: [{ shape: ABILITY.ring, at: CENTER }], spot: [50, 46] });
  assert.isTrue(inZone([50, 46], part.zone));
  assert.isTrue(inZone([44, 52], part.zone), "anywhere under the boss");
  assert.isFalse(inZone([50, 30], part.zone), "in the ring");
  const near = genericAOEs(ATTACK, { aoes: [{ shape: ABILITY.ring, at: CENTER }], spot: [50, 46], reach: 3 });
  assert.deepEqual(near.zone, { c: [50, 46], r: 3 });
});

test("genericAOEs: the other attacks of the step are cut out and shown too", () => {
  const also = standardAOEs(ATTACK, { ability: ABILITY.middle, at: [{ at: [20, 80] }] }).hits;
  const part = genericAOEs(ATTACK, { aoes: [{ shape: ABILITY.cleave, at: CENTER, facing: 0 }], also });
  assert.equal(part.hits.length, 2);
  assert.isFalse(inZone([20, 80], part.zone));
});

test("a spot in an attack fails at build", () => {
  assert.throws(
    () => standardAOEs(ATTACK, { ability: ABILITY.middle, at: [{ at: CENTER }], spot: [52, 50] }),
    "genericAOEs: the spot (52.0, 50.0) is in an attack of its own step",
  );
});

test("groupedAOEs: abilities of one shape are one attack; other shapes are refused", () => {
  const at = [
    { at: [15, 0] as const, facing: 180 },
    { at: [85, 0] as const, facing: 180 },
  ];
  const part = groupedAOEs(ATTACK, { abilities: [ABILITY.laneWest, ABILITY.laneEast], at });
  assert.equal(part.hits.length, 2);
  assert.isTrue(inZone([50, 50], part.zone));
  assert.isFalse(inZone([10, 50], part.zone));
  assert.isFalse(inZone([90, 50], part.zone));
  assert.throws(
    () => groupedAOEs(ATTACK, { abilities: [ABILITY.laneWest, ABILITY.middle], at }),
    "groupedAOEs: the abilities are not one attack",
  );
  assert.throws(() => groupedAOEs(ATTACK, { abilities: [], at }), "groupedAOEs: no ability");
});

test("an ability with no shape is refused", () => {
  assert.throws(
    () => standardAOEs(ATTACK, { ability: ABILITY.cast, at: [{ at: CENTER }] }),
    "the ability has no shape to draw (single-target)",
  );
  assert.throws(
    () => genericAOEs(ATTACK, { aoes: [{ shape: ABILITY.unsized, at: CENTER }] }),
    "the ability has no shape to draw (unknown)",
  );
});
