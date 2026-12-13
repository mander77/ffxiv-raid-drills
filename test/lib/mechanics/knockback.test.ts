import { assert, test } from "vitest";
import { CENTER, inZone } from "../../../src/lib/geometry";
import { knockback } from "../../../src/lib/mechanics/knockback";
import { ATTACK, clockSpot } from "../../fixtures/testFight/library";
import { drawnMatchesRule } from "../../zones";

const given = { from: CENTER, distance: 8, spots: { MT: clockSpot("MT"), OT: clockSpot("OT") }, after: [ATTACK.circle(CENTER, 10)] };

test("knockback: your zone is where you land out of what goes off after the throw", () => {
  const part = knockback(ATTACK, { ...given, role: "MT", reach: 30 });
  assert.isTrue(inZone([50, 40], part.zone), "lands 30 out, past the circle");
  assert.isFalse(inZone([50, 46], part.zone), "lands 24 out, in the circle");
  assert.isFalse(inZone([50, 15], part.zone), "lands past the wall");
  assert.deepEqual(part.knock, { from: CENTER, dist: 20 });
  assert.deepEqual(part.revealOnSpot?.([50, 40]), [ATTACK.thrown([50, 40], [50, 20])], "one arrow from your click");
  assert.deepEqual(part.reveal, given.after);
  assert.deepEqual(part.hits, [], "what goes off after the throw does not hit where you stand");
  assert.deepEqual(part.party, { OT: clockSpot("OT") });
  drawnMatchesRule(part.zone);
});

test("knockback: the fight's own rule says where a landing is safe", () => {
  const westHalf = (p: readonly number[]): boolean => p[0] < 50;
  const part = knockback(ATTACK, { from: CENTER, distance: 8, role: "MT", spots: { MT: [40, 50] }, land: westHalf, reach: 15 });
  assert.isTrue(inZone([45, 40], part.zone));
  assert.isFalse(inZone([55, 45], part.zone), "lands on the east half");
});

test("knockback: a spot that does not land well fails at build", () => {
  assert.throws(
    () => knockback(ATTACK, { ...given, spots: { MT: [50, 46] }, role: "MT" }),
    "knockback: from (50.0, 46.0) MT does not land well",
  );
  assert.throws(() => knockback(ATTACK, { ...given, role: "H1" }), "knockback: no spot for H1");
});
