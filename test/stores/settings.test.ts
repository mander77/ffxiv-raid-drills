// Your Challenge and Watch settings, kept in the browser, with each fight's picks as saved. The rules run on
// the made-up test fight; M11S's picks are in test/data/fights/m11s/components.test.tsx.
import { assert, test } from "vitest";
import { choicesOf, useSettingsStore } from "../../src/stores/settings";
import { TEST_FIGHT } from "../fixtures/testFight";

test("saved settings that the app does not know fall back to the defaults", async () => {
  localStorage.setItem(
    "raid-drills-settings",
    JSON.stringify({ state: { secs: 7, pauseAtMechanics: "yes", choices: { test: { pick: "x" } }, speed: 3 }, version: 2 }),
  );
  await useSettingsStore.persist.rehydrate();
  const s = useSettingsStore.getState();
  assert.equal(s.secs, 6);
  assert.equal(s.pauseAtMechanics, false);
  assert.deepEqual(s.choices[TEST_FIGHT.id], { pick: "x" }, "the picks are kept as saved");
  assert.deepEqual(choicesOf(s.choices[TEST_FIGHT.id], TEST_FIGHT), TEST_FIGHT.fullFight.random, "the fight cleans them");
  assert.equal(s.speed, 1);
});

test("saved choices that are not an object are none", async () => {
  localStorage.setItem("raid-drills-settings", JSON.stringify({ state: { choices: "x" }, version: 2 }));
  await useSettingsStore.persist.rehydrate();
  assert.deepEqual(useSettingsStore.getState().choices, {});
});

test("a setting saved under its old name, stops, is kept", async () => {
  localStorage.setItem("raid-drills-settings", JSON.stringify({ state: { secs: 8, stops: true, choices: {}, speed: 1 }, version: 2 }));
  await useSettingsStore.persist.rehydrate();
  assert.isTrue(useSettingsStore.getState().pauseAtMechanics);
});

test("each fight keeps its own picks", () => {
  useSettingsStore.getState().setChoices(TEST_FIGHT.id, { pick: "a" });
  useSettingsStore.getState().setChoices("other", { pick: "b" });
  assert.deepEqual(useSettingsStore.getState().choices[TEST_FIGHT.id], { pick: "a" });
  assert.deepEqual(useSettingsStore.getState().choices.other, { pick: "b" });
});

test("the store keeps the saved picks of a fight it has not loaded, for that fight to clean", async () => {
  localStorage.setItem("raid-drills-settings", JSON.stringify({ state: { choices: { later: { pick: "x" } } }, version: 2 }));
  await useSettingsStore.persist.rehydrate();
  assert.deepEqual(useSettingsStore.getState().choices.later, { pick: "x" });
  assert.deepEqual(choicesOf(undefined, TEST_FIGHT), TEST_FIGHT.fullFight.random);
});
