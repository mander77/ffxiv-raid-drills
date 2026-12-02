// The tabs of the site, and the tab of an address.
import { assert, test } from "vitest";
import { TABS, tabOf } from "../../src/lib/tabs";

test("the tabs come in the order a player learns the fight", () => {
  assert.deepEqual(
    TABS.map((t) => t.label),
    ["Home", "Learn", "Practice", "Timeline", "Pressure", "Cheat Sheet"],
  );
});

test("an address is on its tab, with or without its fight", () => {
  assert.equal(tabOf("/learn/k-sword")?.label, "Learn");
  assert.equal(tabOf("/m11s/learn/k-sword")?.label, "Learn");
  assert.equal(tabOf("/m11s")?.label, "Home");
  assert.equal(tabOf("/")?.label, "Home");
});

test("only the tab's own address and the pages under it are on it", () => {
  assert.isUndefined(tabOf("/learner"));
  assert.isUndefined(tabOf("/styles"));
});
