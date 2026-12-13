import { assert, test } from "vitest";
import { CENTER, inZone } from "../../../src/lib/geometry";
import { lineStack, wildCharge } from "../../../src/lib/mechanics/wildCharge";
import { partyOf, ROLE_NAMES } from "../../../src/lib/party";
import type { Point } from "../../../src/types";
import { ABILITY, ATTACK, PLAN } from "../../fixtures/testFight/library";
import { drawnMatchesRule } from "../../zones";

const north = { from: CENTER, to: [50, 10] as Point, players: ["MT", "OT"] as const, first: "MT" as const };
const charge = { ability: ABILITY.charge, charges: [north], spots: PLAN.wildCharge } as const;

test("wildCharge: the one who stands first is nearer the boss than the others in the line", () => {
  const mt = wildCharge(ATTACK, { ...charge, role: "MT" });
  assert.isTrue(inZone([50, 30], mt.zone));
  assert.isFalse(inZone([50, 15], mt.zone), "behind OT");
  assert.isFalse(inZone([60, 30], mt.zone), "out of the line");
  const ot = wildCharge(ATTACK, { ...charge, role: "OT" });
  assert.isTrue(inZone([50, 18], ot.zone));
  assert.isFalse(inZone([50, 35], ot.zone), "in front of MT");
  assert.deepEqual(mt.reveal, [ATTACK.line(CENTER, 0, 40, 4)], "a plain line, to its full length");
  assert.deepEqual(mt.hits, []);
  drawnMatchesRule(mt.zone);
});

test("wildCharge: a player in no line stays out of every line", () => {
  const part = wildCharge(ATTACK, { ...charge, role: "H1", reach: 40 });
  assert.deepEqual(part.hits, part.reveal);
  assert.isTrue(inZone([20, 35], part.zone));
  assert.isFalse(inZone([50, 30], part.zone), "on the line");
  drawnMatchesRule(part.zone);
});

test("wildCharge: a player out of their line, in two lines, or a line that is not a rect fails at build", () => {
  assert.throws(
    () => wildCharge(ATTACK, { ...charge, spots: { ...PLAN.wildCharge, OT: [80, 18] }, role: "MT" }),
    "wildCharge: OT stands out of their line",
  );
  assert.throws(() => wildCharge(ATTACK, { ...charge, charges: [north, north], role: "MT" }), "wildCharge: MT is in 2 lines");
  assert.throws(() => wildCharge(ATTACK, { ...charge, ability: ABILITY.cleave, role: "MT" }), "wildCharge: the ability is a cone");
  assert.throws(
    () => wildCharge(ATTACK, { ...charge, charges: [{ ...north, first: "H1" }], role: "MT" }),
    "wildCharge: H1 is not in the line they stand first in",
  );
});

const lightParties = ([1, 2] as const).map((lp) => ({
  from: CENTER,
  to: PLAN.lineStacks[lp === 1 ? "H1" : "H2"],
  players: ROLE_NAMES.filter((who) => partyOf(who).lp === lp),
  on: lp === 1 ? ("H1" as const) : ("H2" as const),
}));
const stacks = { ability: ABILITY.charge, charges: lightParties, spots: PLAN.lineStacks } as const;

test("lineStack: you stand in your light party's line, out of the other one", () => {
  const part = lineStack(ATTACK, { ...stacks, role: "M1", reach: 40 });
  assert.isTrue(inZone([30, 52], part.zone));
  assert.isFalse(inZone([30, 60], part.zone), "out of the line");
  assert.isFalse(inZone([70, 50], part.zone), "in the other light party's line");
  assert.deepEqual(part.reveal, [ATTACK.lineStack(CENTER, 270, 40, 4), ATTACK.lineStack(CENTER, 90, 40, 4)], "drawn with arrows");
  assert.deepEqual(part.hits, [ATTACK.lineStack(CENTER, 90, 40, 4)]);
  drawnMatchesRule(part.zone);
});

test("lineStack: the line on you follows your click", () => {
  const part = lineStack(ATTACK, { ...stacks, role: "H1", reach: 4 });
  assert.deepEqual(part.revealOnSpot?.([50, 20]), [ATTACK.lineStack(CENTER, 0, 40, 4)]);
  assert.deepEqual(part.reveal, part.hits, "only the other light party's line is drawn before your click");
});

test("lineStack: nobody stands first", () => {
  assert.throws(
    () => lineStack(ATTACK, { ...stacks, charges: [{ ...lightParties[0], first: "H1" }], role: "H1" }),
    "lineStack: nobody stands first in a line stack (H1)",
  );
});
