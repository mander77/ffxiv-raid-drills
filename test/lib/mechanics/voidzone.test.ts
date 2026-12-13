import { assert, test } from "vitest";
import { CENTER, inZone } from "../../../src/lib/geometry";
import { voidzone } from "../../../src/lib/mechanics/voidzone";
import { ATTACK } from "../../fixtures/testFight/library";
import { drawnMatchesRule } from "../../zones";

test("voidzone: a puddle that stays, drawn as a puddle, and everywhere else is open", () => {
  const part = voidzone(ATTACK, { radius: 4, at: [CENTER] });
  assert.deepEqual(part.reveal, [ATTACK.puddle(CENTER, 4)]);
  assert.deepEqual(part.hits, part.reveal);
  assert.isTrue(inZone([20, 20], part.zone));
  assert.isFalse(inZone([55, 50], part.zone));
});

test("voidzone: with a spot, the open ground around it", () => {
  const part = voidzone(ATTACK, { radius: 4, at: [CENTER], spot: [50, 35], reach: 8 });
  assert.isTrue(inZone([50, 30], part.zone));
  assert.isFalse(inZone([50, 41], part.zone), "in the puddle");
  drawnMatchesRule(part.zone);
});

test("voidzone: no radius, or a spot in a puddle, fails at build", () => {
  assert.throws(() => voidzone(ATTACK, { radius: 0, at: [CENTER] }), "voidzone: a radius of 0");
  assert.throws(() => voidzone(ATTACK, { radius: 4, at: [CENTER], spot: [52, 50] }), "voidzone: the spot (52.0, 50.0) is in an attack");
});
