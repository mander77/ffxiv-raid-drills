import { assert, test } from "vitest";
import { M11S } from "../../src/data/fights/m11s";
import { choicesOf, usePressureStore } from "../../src/stores/pressure";

test("saved Pressure settings that the app does not know fall back to the defaults", async () => {
  localStorage.setItem(
    "raid-drills-pressure",
    JSON.stringify({ state: { secs: 7, pauseAtMechanics: "yes", choices: { m11s: { raw: "sword", ult: "cw" } }, speed: 3 }, version: 2 }),
  );
  await usePressureStore.persist.rehydrate();
  const s = usePressureStore.getState();
  assert.equal(s.secs, 6);
  assert.equal(s.pauseAtMechanics, false);
  assert.equal(choicesOf(s.choices[M11S.id], M11S).raw, "random");
  assert.equal(choicesOf(s.choices[M11S.id], M11S).ult, "cw");
  assert.equal(s.speed, 1);
});

test("a setting saved under its old name, stops, is kept", async () => {
  localStorage.setItem("raid-drills-pressure", JSON.stringify({ state: { secs: 8, stops: true, choices: {}, speed: 1 }, version: 2 }));
  await usePressureStore.persist.rehydrate();
  assert.isTrue(usePressureStore.getState().pauseAtMechanics);
});

test("each fight keeps its own picks", () => {
  usePressureStore.getState().setChoices(M11S.id, { ...M11S.fullFight.random, ult: "ccw" });
  usePressureStore.getState().setChoices("other", { ult: "cw" });
  assert.equal(choicesOf(usePressureStore.getState().choices[M11S.id], M11S).ult, "ccw");
});

test("the store keeps the saved picks of a fight it has not loaded, for that fight to clean", async () => {
  localStorage.setItem("raid-drills-pressure", JSON.stringify({ state: { choices: { later: { pick: "x" } } }, version: 2 }));
  await usePressureStore.persist.rehydrate();
  assert.deepEqual(usePressureStore.getState().choices.later, { pick: "x" });
  assert.deepEqual(choicesOf(undefined, M11S), M11S.fullFight.random);
});
