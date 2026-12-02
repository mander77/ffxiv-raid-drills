import { assert, test } from "vitest";
import { isReadySlot, isSupport, markRole, otherLightParty, partyOf, READY_SLOTS, ROLES, slotName } from "../../src/lib/party";
import type { SlotName } from "../../src/types";

test("a slot's short name comes from its light party and its role", () => {
  const names = ROLES.flatMap(({ role }) => ([1, 2] as const).map((lp) => slotName({ lp, role })));
  assert.deepEqual(names, ["MT", "OT", "H1", "H2", "M1", "M2", "R1", "R2"]);
});

test("every slot turns into its two parts and back", () => {
  for (const s of ["MT", "OT", "H1", "H2", "M1", "M2", "R1", "R2"] as SlotName[]) assert.equal(slotName(partyOf(s)), s);
  assert.deepEqual(partyOf("OT"), { lp: 2, role: "Tank" });
  assert.deepEqual(partyOf("H1"), { lp: 1, role: "Healer" });
});

test("every role has drills, so every slot can be picked", () => {
  assert.deepEqual(
    ROLES.filter((r) => r.ready).map((r) => r.role),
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
    ROLES.map((r) => markRole(r.role)),
    ["T", "H", "D", "D"],
  );
});

test("the supports are the tanks and the healers", () => {
  assert.deepEqual(
    READY_SLOTS.filter((s) => isSupport(s)),
    ["MT", "OT", "H1", "H2"],
  );
});
