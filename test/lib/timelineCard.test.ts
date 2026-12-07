// The timeline row a Timeline card asks about, on the made-up test fight. M11S's cards are in
// test/data/fights/m11s/timelineCard.test.ts.
import { assert, test } from "vitest";
import { timelineRowOf } from "../../src/lib/timelineCard";
import { TEST_FIGHT } from "../fixtures/testFight";

test("a Timeline card's id names its row; any other card has none", () => {
  const card = TEST_FIGHT.timelineCards[0];
  assert.equal(timelineRowOf({ ...card, id: "n-12" }), 12);
  assert.equal(timelineRowOf({ ...card, id: "r-4" }), 4);
  assert.equal(timelineRowOf({ ...card, id: "h-3" }), 3);
  for (const c of TEST_FIGHT.timelineCards) assert.isAtLeast(timelineRowOf(c) ?? -1, 0, c.id);
  assert.isNull(timelineRowOf(TEST_FIGHT.learnCards[0]));
  assert.isNull(timelineRowOf({ ...card, id: "k-sword" }));
});
