import { assert, test } from "vitest";
import { CENTER, inZone } from "../../../src/lib/geometry";
import { baitAway } from "../../../src/lib/mechanics/baitAway";
import { ABILITY, ATTACK, PLAN } from "../../fixtures/testFight/library";
import { drawnMatchesRule } from "../../zones";

const circles = { ability: ABILITY.bait, baits: [{ on: "H1" }, { on: "H2" }], spots: PLAN.spread } as const;
const SIX = ["H1", "H2", "M1", "M2", "R1", "R2"] as const;
const cleaves = {
  ability: ABILITY.tankCleave,
  baits: [
    { on: "MT", from: CENTER },
    { on: "OT", from: CENTER },
    { on: "H1", from: CENTER, ability: ABILITY.sharedCleave, with: SIX.filter((who) => who !== "H1") },
  ],
  spots: PLAN.cleaves,
} as const;

test("baitAway: a circle on you is drawn where you click, and shows while the step is asked", () => {
  const part = baitAway(ATTACK, { ...circles, role: "H1", reach: 6 });
  assert.deepEqual(part.revealOnSpot?.([20, 50]), [ATTACK.circle([20, 50], 3)]);
  assert.equal(part.bait, 7.5, "the bait circle, in arena units");
  assert.deepEqual(part.hits, [ATTACK.circle(PLAN.spread.H2, 3)], "the other healer's bait");
  assert.deepEqual(part.reveal, part.hits);
  assert.deepEqual(part.zone, { c: PLAN.spread.H1, r: 6 });
});

test("baitAway: your bait must miss everyone else", () => {
  const part = baitAway(ATTACK, { ...circles, role: "H1", reach: 20 });
  assert.isTrue(inZone([20, 45], part.zone));
  assert.isFalse(inZone([26, 34], part.zone), "your circle would hit M1");
  drawnMatchesRule(part.zone);
});

test("baitAway: a player with no bait stays out of every bait", () => {
  const part = baitAway(ATTACK, { ...circles, role: "M1", reach: 20 });
  assert.isUndefined(part.revealOnSpot);
  assert.isUndefined(part.bait);
  assert.isTrue(inZone([28, 28], part.zone));
  assert.isFalse(inZone([22, 44], part.zone), "in H1's bait");
});

test("baitAway: a cone comes from its source toward its player", () => {
  const part = baitAway(ATTACK, { ...cleaves, role: "MT", reach: 5 });
  assert.deepEqual(part.revealOnSpot?.([36, 36]), [ATTACK.cone(CENTER, 315, 90, 30)]);
  assert.isUndefined(part.bait, "only a circle on you shows while it is asked");
  assert.isTrue(inZone([36, 36], part.zone));
});

test("baitAway: the players who share a bait stand inside it", () => {
  const part = baitAway(ATTACK, { ...cleaves, role: "M1", reach: 10 });
  assert.deepEqual(part.reveal[0], ATTACK.cone(CENTER, 180, 45, 30), "the shared cone, aimed at H1");
  assert.equal(part.hits.length, 2, "the tanks' cones");
  assert.isTrue(inZone([48, 75], part.zone));
  assert.isFalse(inZone([40, 70], part.zone), "out of the shared cone");
  drawnMatchesRule(part.zone);
});

test("baitAway: a line that others share is a Line Stack, drawn with arrows", () => {
  const line = { shape: "rect", range: 20, width: 4 } as const;
  const given = { ability: line, baits: [{ on: "MT", from: CENTER, with: ["OT"] }], spots: { MT: [50, 40], OT: [50, 30] } } as const;
  const own = baitAway(ATTACK, { ...given, role: "MT", reach: 1 });
  assert.deepEqual(own.revealOnSpot?.([50, 40]), [ATTACK.lineStack(CENTER, 0, 20, 4)], "yours, toward your click");
  const shared = baitAway(ATTACK, { ...given, role: "OT", reach: 1 });
  assert.deepEqual(shared.reveal, [ATTACK.lineStack(CENTER, 0, 20, 4)], "the line you share");
});

test("baitAway: a bait on a player who does not take it, or a sharer out of it, fails at build", () => {
  assert.throws(() => baitAway(ATTACK, { ...circles, spots: { ...PLAN.spread, M1: [22, 46] }, role: "MT" }), "baitAway: H1's bait hits M1");
  assert.throws(
    () => baitAway(ATTACK, { ...cleaves, spots: { ...PLAN.cleaves, R2: [80, 80] }, role: "MT" }),
    "baitAway: R2 shares H1's bait but stands out of it",
  );
  assert.throws(() => baitAway(ATTACK, { ...circles, spots: { H1: [20, 50] }, role: "H1" }), "baitAway: no spot for H2, who takes a bait");
});

test("baitAway: a bait that drops is a puddle where you stand, which may land on the others", () => {
  // Everyone stands together: each puddle covers the others when it lands.
  const together = { H1: [20, 50], H2: [21, 50], M1: [20, 51] } as const;
  const part = baitAway(ATTACK, {
    ability: ABILITY.bait,
    baits: [{ on: "H1" }, { on: "H2" }, { on: "M1" }],
    spots: together,
    role: "H1",
    reach: 6,
    drop: 3,
  });
  assert.equal(part.bait, 7.5, "the circle on you while the step is asked");
  assert.deepEqual(part.drop, { r: 7.5, life: 3 }, "the puddle, its size and how long it stays");
  assert.isUndefined(part.revealOnSpot, "the step's drop draws your puddle where you click");
  assert.deepEqual(part.hits, []);
  assert.deepEqual(part.zone, { c: together.H1, r: 6 });
});

test("baitAway: a puddle that is not a circle on its player, or stays no time, fails at build", () => {
  const given = { ability: ABILITY.bait, spots: PLAN.cleaves, role: "MT", drop: 3 } as const;
  assert.throws(() => baitAway(ATTACK, { ...given, baits: [{ on: "MT", from: CENTER }] }), "MT's puddle is not a circle on them");
  assert.throws(() => baitAway(ATTACK, { ...given, ability: ABILITY.tankCleave, baits: [{ on: "MT" }] }), "is not a circle");
  assert.throws(() => baitAway(ATTACK, { ...given, baits: [{ on: "MT" }], drop: 0 }), "a puddle that stays 0 seconds");
});
