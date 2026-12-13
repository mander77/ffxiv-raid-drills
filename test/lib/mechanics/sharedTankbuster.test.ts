import { assert, test } from "vitest";
import { CENTER, inZone } from "../../../src/lib/geometry";
import { sharedTankbuster } from "../../../src/lib/mechanics/sharedTankbuster";
import { ABILITY, ATTACK, PLAN } from "../../fixtures/testFight/library";
import { drawnMatchesRule } from "../../zones";

const given = { ability: ABILITY.buster, at: [50, 20], sharers: ["MT", "OT"], spots: PLAN.sharedBuster } as const;

test("sharedTankbuster: a tank's zone is inside the buster, which they take on purpose", () => {
  const part = sharedTankbuster(ATTACK, { ...given, role: "MT" });
  assert.deepEqual(part.reveal, [ATTACK.circle([50, 20], 4)]);
  assert.deepEqual(part.hits, [], "the tanks share it");
  assert.isTrue(inZone([50, 26], part.zone));
  assert.isFalse(inZone([50, 31], part.zone), "out of the buster");
  assert.deepEqual(part.party?.OT, PLAN.sharedBuster.OT);
  drawnMatchesRule(part.zone);
});

test("sharedTankbuster: the others stay out of it", () => {
  const part = sharedTankbuster(ATTACK, { ...given, role: "M1", reach: 15 });
  assert.deepEqual(part.hits, part.reveal);
  assert.isTrue(inZone(PLAN.sharedBuster.M1, part.zone));
  assert.isFalse(inZone([44, 22], part.zone), "in the buster");
  drawnMatchesRule(part.zone);
});

test("sharedTankbuster: a cone comes from the boss toward the tank", () => {
  const part = sharedTankbuster(ATTACK, { ...given, ability: ABILITY.busterCone, from: CENTER, role: "OT", reach: 4 });
  assert.deepEqual(part.reveal, [ATTACK.cone(CENTER, 0, 60, 30)]);
  assert.isTrue(inZone([51, 22], part.zone));
});

test("sharedTankbuster: a tank out of the buster, or a player in it who does not share it, fails at build", () => {
  assert.throws(
    () => sharedTankbuster(ATTACK, { ...given, spots: { ...PLAN.sharedBuster, OT: [80, 20] }, role: "MT" }),
    "sharedTankbuster: OT shares the buster but stands out of it",
  );
  assert.throws(
    () => sharedTankbuster(ATTACK, { ...given, spots: { ...PLAN.sharedBuster, M1: [45, 22] }, role: "M1" }),
    "sharedTankbuster: the spot (45.0, 22.0) is in an attack",
  );
  assert.throws(() => sharedTankbuster(ATTACK, { ...given, spots: { MT: [50, 20] }, role: "H1" }), "sharedTankbuster: no spot for H1");
});
