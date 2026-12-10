// The Timeline cards, built from a timeline, and the row each one asks about, on the made-up test
// fight. M11S's cards are in test/data/fights/m11s/timelineCard.test.ts and cards.test.ts.
import { assert, test } from "vitest";
import { canOffer, timelineRowOf } from "../../src/lib/timelineCard";
import type { TimelineRow } from "../../src/types";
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
    assert.equal(q.options.find((o) => o.correct)?.t, timeline[row + 1].n, c.id);
    assert.notInclude(
      q.options.map((o) => o.t),
      timeline[row].n,
      `${c.id} does not offer the row that just happened`,
    );
  }
  const raidwide = timelineCards.find((c) => c.id === "r-0")?.build("H1");
  assert.equal(raidwide?.options.find((o) => o.correct)?.t, "Test Raidwide");
});

test("a row that comes back to an earlier row is offered only once that row has happened", () => {
  const job = () => ["Do it."];
  const timeline: TimelineRow[] = [
    { t: "0:10", n: "Spread", job },
    { t: "0:20", n: "Stack", job },
    { t: "0:30", n: "Spread (Second Time)", after: "Spread", job },
  ];
  // Spread is row 0, so row 2 can be offered from the first card on; a row with no `after` always.
  assert.isTrue(canOffer(timeline, timeline[2], 0));
  assert.isTrue(canOffer(timeline, timeline[1], 0));
  const later: TimelineRow[] = [{ t: "0:05", n: "Stack", job }, ...timeline.slice(0, 1).map((r) => ({ ...r, t: "0:15" }))];
  const back: TimelineRow = { t: "0:30", n: "Spread (Second Time)", after: "Spread", job };
  assert.isFalse(canOffer(later, back, 0), "before Spread happened");
  assert.isTrue(canOffer(later, back, 1), "once Spread happened");
});
