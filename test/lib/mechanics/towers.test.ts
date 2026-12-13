import { assert, test } from "vitest";
import { inZone } from "../../../src/lib/geometry";
import { standardAOEs } from "../../../src/lib/mechanics/genericAOEs";
import { towers } from "../../../src/lib/mechanics/towers";
import type { Point } from "../../../src/types";
import { ABILITY, ATTACK, PLAN } from "../../fixtures/testFight/library";
import { drawnMatchesRule } from "../../zones";

test("towers: your zone is the tower you were given; the towers show while the step is asked", () => {
  const part = towers(ATTACK, { ability: ABILITY.tower, role: "H1", towers: PLAN.towers });
  assert.deepEqual(part.zone, { c: [30, 70], r: 8 });
  assert.deepEqual(part.cue?.[2], { t: "tower", x: 30, y: 70, r: 8, soak: 2 });
  assert.equal(part.cue?.length, 4);
  assert.equal(part.hits.length, 3, "the towers that are not yours");
  assert.equal(part.party?.R1, "you", "your tower's other soaker");
  assert.notProperty(part.party, "H1");
});

test("towers: a role tower takes only its job type; the tanks' is drawn as a tank tower", () => {
  const given = { ability: ABILITY.tower, towers: PLAN.tankTowers, spots: PLAN.awayFromTankTowers };
  const part = towers(ATTACK, { ...given, role: "MT" });
  assert.deepEqual(part.cue?.[0], { t: "tower", x: 50, y: 20, r: 8, soak: 1, tank: true });
  assert.deepEqual(part.party?.OT, [50, 80], "a tower's only soaker stands on its middle");
  assert.deepEqual(part.party?.H1, PLAN.awayFromTankTowers.H1);
  assert.throws(
    () => towers(ATTACK, { ...given, role: "MT", towers: [{ at: [50, 20], soakers: ["H1"], role: "Tank" }] }),
    "towers: H1 may not soak a Tank tower",
  );
  const healers = towers(ATTACK, { ability: ABILITY.tower, role: "H1", towers: [{ at: [50, 20], soakers: ["H1"], role: "Healer" }] });
  assert.deepEqual(healers.cue?.[0], { t: "tower", x: 50, y: 20, r: 8, soak: 1 }, "only the tanks' tower has the shield");
  assert.throws(
    () => towers(ATTACK, { ability: ABILITY.tower, role: "MT", towers: [{ at: [50, 20], soakers: ["MT"], role: "Healer" }] }),
    "towers: MT may not soak a Healer tower",
  );
});

test("towers: a tower with its own ability has its own size", () => {
  const [first, ...rest] = PLAN.towers;
  const part = towers(ATTACK, { ability: ABILITY.tower, role: "H2", towers: [{ ...first, ability: ABILITY.stack }, ...rest] });
  assert.deepEqual(part.cue?.[0], { t: "tower", x: 30, y: 30, r: 10, soak: 2 });
  assert.deepEqual(part.hits[0], ATTACK.circle([30, 30], ABILITY.stack.range), "it goes off at its own size");
  assert.deepEqual(part.cue?.[1], { t: "tower", x: 70, y: 30, r: 8, soak: 2 }, "the others keep the step's");
  assert.deepEqual(towers(ATTACK, { ability: ABILITY.tower, role: "MT", towers: [{ ...first, ability: ABILITY.stack }, ...rest] }).zone, {
    c: [30, 30],
    r: 10,
  });
  assert.throws(
    () => towers(ATTACK, { ability: ABILITY.tower, role: "H2", towers: [{ ...first, ability: ABILITY.cleave }, ...rest] }),
    "towers: the ability is a cone, not a circle",
  );
});

test("towers: a player with no tower stays out of every tower, around their spot", () => {
  const also = standardAOEs(ATTACK, { ability: ABILITY.middle, at: [{ at: [50, 50] }] }).hits;
  const part = towers(ATTACK, { ability: ABILITY.tower, role: "M1", towers: PLAN.tankTowers, spots: PLAN.awayFromTankTowers, also });
  assert.isTrue(inZone([20, 50], part.zone));
  assert.isFalse(inZone([50, 22], part.zone), "in a tank's tower");
  assert.isFalse(inZone([45, 50], part.zone), "in the step's other attack");
  assert.deepEqual(part.reveal, also, "a tower that is soaked shows no attack");
  drawnMatchesRule(part.zone);
});

test("towers: the wrong number of soakers, two towers for one player, or no tower and no spot fails at build", () => {
  const two = PLAN.towers;
  assert.throws(
    () => towers(ATTACK, { ability: ABILITY.tower, role: "MT", towers: [{ at: [30, 30], soakers: ["MT"], soak: 2 }] }),
    "towers: a tower for 2 has 1 soakers (MT)",
  );
  assert.throws(() => towers(ATTACK, { ability: ABILITY.tower, role: "MT", towers: [...two, two[0]] }), "towers: MT soaks 2 towers");
  assert.throws(
    () => towers(ATTACK, { ability: ABILITY.tower, role: "MT", towers: two.slice(1) }),
    "towers: MT soaks no tower and has no spot",
  );
  const inTower = { H1: [50, 22] as Point };
  assert.throws(
    () => towers(ATTACK, { ability: ABILITY.tower, role: "H1", towers: PLAN.tankTowers, spots: inTower }),
    "towers: the spot (50.0, 22.0) is in an attack",
  );
  assert.throws(() => towers(ATTACK, { ability: ABILITY.cleave, role: "MT", towers: two }), "towers: the ability is a cone, not a circle");
});
