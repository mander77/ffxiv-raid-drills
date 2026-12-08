import { assert, test } from "vitest";
import {
  isReadySlot,
  isSupport,
  isTank,
  JOB_TYPES,
  markJobType,
  otherLightParty,
  otherTank,
  partyBy,
  partyOf,
  READY_SLOTS,
  slotName,
} from "../../src/lib/party";
import type { SlotName } from "../../src/types";

test("a slot's short name comes from its light party and its role", () => {
  const names = JOB_TYPES.flatMap(({ jobType }) => ([1, 2] as const).map((lp) => slotName({ lp, jobType: jobType })));
  assert.deepEqual(names, ["MT", "OT", "H1", "H2", "M1", "M2", "R1", "R2"]);
});

test("every slot turns into its two parts and back", () => {
  for (const s of ["MT", "OT", "H1", "H2", "M1", "M2", "R1", "R2"] as SlotName[]) assert.equal(slotName(partyOf(s)), s);
  assert.deepEqual(partyOf("OT"), { lp: 2, jobType: "Tank" });
  assert.deepEqual(partyOf("H1"), { lp: 1, jobType: "Healer" });
});

test("every role has drills, so every slot can be picked", () => {
  assert.deepEqual(
    JOB_TYPES.filter((r) => r.ready).map((r) => r.jobType),
    ["Tank", "Healer", "Melee", "Ranged"],
  );
  assert.deepEqual(READY_SLOTS, ["MT", "OT", "H1", "H2", "M1", "M2", "R1", "R2"]);
  assert.deepEqual(["MT", "OT", "H1", "H2", "M1", "M2", "R1", "R2"].filter(isReadySlot), ["MT", "OT", "H1", "H2", "M1", "M2", "R1", "R2"]);
  for (const v of ["h1", "toString", "", 1, null, undefined, {}]) assert.isFalse(isReadySlot(v));
});

test("the same role in the other light party", () => {
  assert.equal(otherLightParty("H1"), "H2");
  assert.equal(otherLightParty("M2"), "M1");
  assert.equal(otherLightParty("MT"), "OT");
});

test("each role's player mark has its colour", () => {
  assert.deepEqual(
    JOB_TYPES.map((r) => markJobType(r.jobType)),
    ["T", "H", "D", "D"],
  );
});

test("the supports are the tanks and the healers", () => {
  assert.deepEqual(
    READY_SLOTS.filter((s) => isSupport(s)),
    ["MT", "OT", "H1", "H2"],
  );
});

test("the tanks are MT and OT, and each one's other tank is the other", () => {
  assert.deepEqual(
    READY_SLOTS.filter((s) => isTank(s)),
    ["MT", "OT"],
  );
  assert.equal(otherTank("MT"), "OT");
  assert.equal(otherTank("OT"), "MT");
});

test("partyBy puts every other player at the spot it gives them, in party list order", () => {
  const party = partyBy("H1", (x) => (x === "MT" ? [50, 40] : "you"));
  assert.deepEqual(Object.keys(party), ["MT", "OT", "H2", "M1", "M2", "R1", "R2"]);
  assert.deepEqual(party.MT, [50, 40]);
  assert.equal(party.R2, "you");
});
