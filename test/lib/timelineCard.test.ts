// The Timeline cards, built from a timeline, on the made-up test fight, and the row each one asks
// about, on every fight (ENGINE_FIGHTS). M11S's cards are in test/data/fights/m11s/cards.test.ts.
import { assert, test } from "vitest";
import { canOffer, timelineRowOf } from "../../src/lib/timelineCard";
import type { TimelineRow } from "../../src/types";
import { ENGINE_FIGHTS } from "../fights";
import { TEST_FIGHT } from "../fixtures/testFight";

test.each(ENGINE_FIGHTS)("$id: a Timeline card's id names its row; any other card has none", (fight) => {
  const card = fight.timelineCards[0];
  assert.equal(timelineRowOf({ ...card, id: "n-12" }), 12);
  assert.equal(timelineRowOf({ ...card, id: "r-4" }), 4);
  assert.equal(timelineRowOf({ ...card, id: "h-3" }), 3);
  for (const c of fight.timelineCards) assert.isAtLeast(timelineRowOf(c) ?? -1, 0, c.id);
  for (const c of fight.learnCards) assert.isNull(timelineRowOf(c), c.id);
  assert.isNull(timelineRowOf({ ...card, id: "k-sword" }));
});

test("each row but the last asks what comes next, and the next raidwide is asked before it", () => {
  const { timeline, timelineCards } = TEST_FIGHT;
  // The test fight's one raidwide is row 1: only row 0 has a raidwide still to come.
  assert.deepEqual(
    timelineCards.map((c) => c.id),
    ["n-0", "r-0", "n-1", "n-2", "n-3"],
  );
  for (const c of timelineCards.filter((x) => x.id.startsWith("n-"))) {
    const row = timelineRowOf(c) ?? -1;
    const q = c.build("H1");
    assert.equal(q.options.find((o) => o.correct)?.text, timeline[row + 1].name, c.id);
    assert.notInclude(
      q.options.map((o) => o.text),
      timeline[row].name,
      `${c.id} does not offer the row that just happened`,
    );
  }
  const raidwide = timelineCards.find((c) => c.id === "r-0")?.build("H1");
  assert.equal(raidwide?.options.find((o) => o.correct)?.text, "Test Raidwide");
});

test("a row that comes back to an earlier row is offered only once that row has happened", () => {
  const job = () => ["Do it."];
  const timeline: TimelineRow[] = [
    { time: "0:10", name: "Spread", job },
    { time: "0:20", name: "Stack", job },
    { time: "0:30", name: "Spread (Second Time)", after: "Spread", job },
  ];
  // Spread is row 0, so row 2 can be offered from the first card on; a row with no `after` always.
  assert.isTrue(canOffer(timeline, timeline[2], 0));
  assert.isTrue(canOffer(timeline, timeline[1], 0));
  const later: TimelineRow[] = [{ time: "0:05", name: "Stack", job }, ...timeline.slice(0, 1).map((r) => ({ ...r, t: "0:15" }))];
  const back: TimelineRow = { time: "0:30", name: "Spread (Second Time)", after: "Spread", job };
  assert.isFalse(canOffer(later, back, 0), "before Spread happened");
  assert.isTrue(canOffer(later, back, 1), "once Spread happened");
});
