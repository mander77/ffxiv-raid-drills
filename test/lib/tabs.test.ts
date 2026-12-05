// The tabs of the site, and the tab of an address.
import { assert, test } from "vitest";
import { pageTitle, SITE_NAME, TABS, tabOf } from "../../src/lib/tabs";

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

test("a page title runs from the most specific part to the site name, and skips empty parts", () => {
  assert.equal(pageTitle("Dance", "Learn", "M11S"), "Dance – Learn – M11S – FFXIV Raid Drills");
  assert.equal(pageTitle(undefined, "Home", undefined), "Home – FFXIV Raid Drills");
  assert.equal(pageTitle(), SITE_NAME);
});
