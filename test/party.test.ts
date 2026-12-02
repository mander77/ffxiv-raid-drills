import { assert, test } from "vitest";
import { M11S } from "../src/data/fights/m11s";
import { m11sChoices, RANDOM } from "../src/data/fights/m11s/fight";
import { isReadySlot, isSupport, markRole, otherLightParty, partyOf, READY_SLOTS, ROLES, slotName } from "../src/lib/party";
import { parseChoices } from "../src/lib/pressure";
import { type ByRole, type BySlot, byHealer, byLp, byRole, bySlot } from "../src/lib/slots";
import type { SlotName } from "../src/types";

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

test("saved or linked picks keep only values their row lists", () => {
  assert.deepEqual(m11sChoices(null), RANDOM);
  assert.deepEqual(parseChoices(M11S, "raw=axe,set1=axe-sword-scythe,ult=sideways,nope=1"), {
    ...RANDOM,
    raw: "axe",
    set1: "axe-sword-scythe",
  });
});

test("bySlot gives your slot's value, and fails for a slot with none yet", () => {
  const sides = { MT: "lead", OT: "back", H1: "left", H2: "right", M1: "front", M2: "behind", R1: "far left", R2: "far right" };
  assert.equal(bySlot("H2", sides), "right");
  // Every role can be picked now, so a missing value can only come from outside the type check.
  const { OT: _ot, ...noOt } = sides;
  assert.throws(() => bySlot("OT", noOt as unknown as BySlot<string>), "No answer for OT yet");
});

test("byRole gives your role's value, and fails for a role with none yet", () => {
  const roles = { Tank: "hold", Healer: "heal", Melee: "hit", Ranged: "shoot" };
  assert.equal(byRole("H2", roles), "heal");
  assert.equal(byRole("MT", roles), "hold");
  const { Tank: _tank, ...noTank } = roles;
  assert.throws(() => byRole("MT", noTank as unknown as ByRole<string>), "No answer for Tank yet");
});

test("byLp gives your light party's value", () => {
  assert.deepEqual(
    (["MT", "H1", "M1", "R1", "OT", "H2", "M2", "R2"] as const).map((s) => byLp(s, "west", "east")),
    ["west", "west", "west", "west", "east", "east", "east", "east"],
  );
});

test("the supports are the tanks and the healers", () => {
  assert.deepEqual(
    READY_SLOTS.filter((s) => isSupport(s)),
    ["MT", "OT", "H1", "H2"],
  );
});

test("byHealer gives a healer's value, and fails for any other slot", () => {
  assert.equal(byHealer("H2", { H1: "NW", H2: "SW" }), "SW");
  assert.throws(() => byHealer("M1", { H1: "NW", H2: "SW" }), "M1 is not a healer");
});
