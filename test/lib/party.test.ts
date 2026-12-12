import { assert, test } from "vitest";
import {
  isReadyRole,
  isSupport,
  isTank,
  JOB_TYPES,
  markJobType,
  otherHealer,
  otherLightParty,
  otherTank,
  partyBy,
  partyOf,
  READY_ROLES,
  roleName,
} from "../../src/lib/party";
import type { Role } from "../../src/types";

test("a role's short name comes from its light party and its job type", () => {
  const names = JOB_TYPES.flatMap(({ jobType }) => ([1, 2] as const).map((lp) => roleName({ lp, jobType })));
  assert.deepEqual(names, ["MT", "OT", "H1", "H2", "M1", "M2", "R1", "R2"]);
});

test("every role turns into its two parts and back", () => {
  for (const role of ["MT", "OT", "H1", "H2", "M1", "M2", "R1", "R2"] as Role[]) assert.equal(roleName(partyOf(role)), role);
  assert.deepEqual(partyOf("OT"), { lp: 2, jobType: "Tank" });
  assert.deepEqual(partyOf("H1"), { lp: 1, jobType: "Healer" });
});

test("every job type has drills, so every role can be picked", () => {
  assert.deepEqual(
    JOB_TYPES.filter((r) => r.ready).map((r) => r.jobType),
    ["Tank", "Healer", "Melee", "Ranged"],
  );
  assert.deepEqual(READY_ROLES, ["MT", "OT", "H1", "H2", "M1", "M2", "R1", "R2"]);
  assert.deepEqual(["MT", "OT", "H1", "H2", "M1", "M2", "R1", "R2"].filter(isReadyRole), ["MT", "OT", "H1", "H2", "M1", "M2", "R1", "R2"]);
  for (const v of ["h1", "toString", "", 1, null, undefined, {}]) assert.isFalse(isReadyRole(v));
});

test("the same job type in the other light party", () => {
  assert.equal(otherLightParty("H1"), "H2");
  assert.equal(otherLightParty("M2"), "M1");
  assert.equal(otherLightParty("MT"), "OT");
});

test("each job type's player mark has its colour", () => {
  assert.deepEqual(
    JOB_TYPES.map((r) => markJobType(r.jobType)),
    ["T", "H", "D", "D"],
  );
});

test("the supports are the tanks and the healers", () => {
  assert.deepEqual(
    READY_ROLES.filter((role) => isSupport(role)),
    ["MT", "OT", "H1", "H2"],
  );
});

test("the tanks are MT and OT, and each one's other tank is the other", () => {
  assert.deepEqual(
    READY_ROLES.filter((role) => isTank(role)),
    ["MT", "OT"],
  );
  assert.equal(otherTank("MT"), "OT");
  assert.equal(otherTank("OT"), "MT");
});

test("each healer's other healer is the other, and any other role throws", () => {
  assert.equal(otherHealer("H1"), "H2");
  assert.equal(otherHealer("H2"), "H1");
  assert.throws(() => otherHealer("MT"), /not a healer/);
});

test("partyBy puts every other player at the spot it gives them, in party list order", () => {
  const party = partyBy("H1", (x) => (x === "MT" ? [50, 40] : "you"));
  assert.deepEqual(Object.keys(party), ["MT", "OT", "H2", "M1", "M2", "R1", "R2"]);
  assert.deepEqual(party.MT, [50, 40]);
  assert.equal(party.R2, "you");
});
