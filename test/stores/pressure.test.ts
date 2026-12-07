// Your Pressure settings, kept in the browser, with each fight's picks as saved. The rules run on
// the made-up test fight; M11S's picks are in test/data/fights/m11s/components.test.tsx.
import { assert, test } from "vitest";
import { choicesOf, usePressureStore } from "../../src/stores/pressure";
import { TEST_FIGHT } from "../fixtures/testFight";

test("saved Pressure settings that the app does not know fall back to the defaults", async () => {
  localStorage.setItem(
    "raid-drills-pressure",
    JSON.stringify({ state: { secs: 7, pauseAtMechanics: "yes", choices: { test: { pick: "x" } }, speed: 3 }, version: 2 }),
  );
  await usePressureStore.persist.rehydrate();
  const s = usePressureStore.getState();
  assert.equal(s.secs, 6);
  assert.equal(s.pauseAtMechanics, false);
  assert.deepEqual(s.choices[TEST_FIGHT.id], { pick: "x" }, "the picks are kept as saved");
  assert.deepEqual(choicesOf(s.choices[TEST_FIGHT.id], TEST_FIGHT), TEST_FIGHT.fullFight.random, "the fight cleans them");
  assert.equal(s.speed, 1);
});

test("saved choices that are not an object are none", async () => {
  localStorage.setItem("raid-drills-pressure", JSON.stringify({ state: { choices: "x" }, version: 2 }));
  await usePressureStore.persist.rehydrate();
  assert.deepEqual(usePressureStore.getState().choices, {});
});

test("a setting saved under its old name, stops, is kept", async () => {
  localStorage.setItem("raid-drills-pressure", JSON.stringify({ state: { secs: 8, stops: true, choices: {}, speed: 1 }, version: 2 }));
  await usePressureStore.persist.rehydrate();
  assert.isTrue(usePressureStore.getState().pauseAtMechanics);
});

test("each fight keeps its own picks", () => {
  usePressureStore.getState().setChoices(TEST_FIGHT.id, { pick: "a" });
  usePressureStore.getState().setChoices("other", { pick: "b" });
  assert.deepEqual(usePressureStore.getState().choices[TEST_FIGHT.id], { pick: "a" });
  assert.deepEqual(usePressureStore.getState().choices.other, { pick: "b" });
});

test("the store keeps the saved picks of a fight it has not loaded, for that fight to clean", async () => {
  localStorage.setItem("raid-drills-pressure", JSON.stringify({ state: { choices: { later: { pick: "x" } } }, version: 2 }));
  await usePressureStore.persist.rehydrate();
  assert.deepEqual(usePressureStore.getState().choices.later, { pick: "x" });
  assert.deepEqual(choicesOf(undefined, TEST_FIGHT), TEST_FIGHT.fullFight.random);
});
