// M11S's Timeline cards: each one names the timeline row it asks about.
import { assert, test } from "vitest";
import { TIMELINE_CARDS } from "../../../../src/data/fights/m11s/cards";
import { timelineRowOf } from "../../../../src/lib/timelineCard";

test("a Timeline card's id names its row; any other card has none", () => {
  const card = TIMELINE_CARDS[0];
  assert.equal(timelineRowOf({ ...card, id: "n-12" }), 12);
  assert.equal(timelineRowOf({ ...card, id: "h-3" }), 3);
  for (const c of TIMELINE_CARDS) assert.isAtLeast(timelineRowOf(c) ?? -1, 0, c.id);
  assert.isNull(timelineRowOf({ ...card, id: "k-sword" }));
});
