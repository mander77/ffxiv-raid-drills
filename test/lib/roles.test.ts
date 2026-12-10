// Answers by role, job type, light party or healer.
import { assert, test } from "vitest";
import { type ByJobType, type ByRole, byHealer, byJobType, byLp, byRole, byTank } from "../../src/lib/roles";

test("byRole gives your role's value, and fails for a role with none yet", () => {
  const sides = { MT: "lead", OT: "back", H1: "left", H2: "right", M1: "front", M2: "behind", R1: "far left", R2: "far right" };
  assert.equal(byRole("H2", sides), "right");
  // Every job type can be picked now, so a missing value can only come from outside the type check.
  const { OT: _ot, ...noOt } = sides;
  assert.throws(() => byRole("OT", noOt as unknown as ByRole<string>), "No answer for OT yet");
});

test("byJobType gives your job type's value, and fails for a job type with none yet", () => {
  const jobTypes = { Tank: "hold", Healer: "heal", Melee: "hit", Ranged: "shoot" };
  assert.equal(byJobType("H2", jobTypes), "heal");
  assert.equal(byJobType("MT", jobTypes), "hold");
  const { Tank: _tank, ...noTank } = jobTypes;
  assert.throws(() => byJobType("MT", noTank as unknown as ByJobType<string>), "No answer for Tank yet");
});

test("byLp gives your light party's value", () => {
  assert.deepEqual(
    (["MT", "H1", "M1", "R1", "OT", "H2", "M2", "R2"] as const).map((role) => byLp(role, "west", "east")),
    ["west", "west", "west", "west", "east", "east", "east", "east"],
  );
});

test("byHealer gives a healer's value, and fails for any other role", () => {
  assert.equal(byHealer("H2", { H1: "NW", H2: "SW" }), "SW");
  assert.throws(() => byHealer("M1", { H1: "NW", H2: "SW" }), "M1 is not a healer");
});

test("byTank gives a tank's value, and fails for any other role", () => {
  assert.equal(byTank("OT", { MT: "north", OT: "south" }), "south");
  assert.throws(() => byTank("H1", { MT: "north", OT: "south" }), "H1 is not a tank");
});
