import { assert, test } from "vitest";
import { CENTER, inZone } from "../../../src/lib/geometry";
import { lineOfSightAOE } from "../../../src/lib/mechanics/lineOfSightAOE";
import { ABILITY, ATTACK, SIGHT_ROCK } from "../../fixtures/testFight/library";

const given = { ability: ABILITY.shockwave, from: CENTER, blocker: SIGHT_ROCK };

test("lineOfSightAOE: the whole arena but the shadow behind the blocker", () => {
  const part = lineOfSightAOE(ATTACK, given);
  assert.deepEqual(part.reveal, [ATTACK.lineOfSight(CENTER, [50, 25], 2)]);
  assert.deepEqual(part.hits, part.reveal);
  assert.isTrue(inZone([50, 10], part.zone), "behind the rock");
  assert.isFalse(inZone([60, 10], part.zone), "off to the side");
  assert.isFalse(inZone([50, 40], part.zone), "in front of the rock");
  assert.isTrue("fn" in part.zone && inZone(part.zone.label, part.zone), "its shown spot is in the shadow");
});

test("lineOfSightAOE: with a spot, the shadow around it", () => {
  const part = lineOfSightAOE(ATTACK, { ...given, spot: [50, 10], reach: 5 });
  assert.isTrue(inZone([51, 8], part.zone));
  assert.isFalse(inZone([50, 3], part.zone), "past the reach");
  assert.deepEqual(part.zone, { c: [50, 10], r: 5 }, "the shadow holds the whole reach");
});

test("lineOfSightAOE: an ability that does not reach the whole arena, or is not a circle, fails at build", () => {
  assert.throws(() => lineOfSightAOE(ATTACK, { ...given, ability: { shape: "circle", range: 10 } }), "does not reach the whole arena");
  assert.throws(() => lineOfSightAOE(ATTACK, { ...given, ability: ABILITY.cleave }), "lineOfSightAOE: the ability is a cone");
  assert.throws(() => lineOfSightAOE(ATTACK, { ...given, spot: [50, 40] }), "lineOfSightAOE: the spot (50.0, 40.0) is in an attack");
});
