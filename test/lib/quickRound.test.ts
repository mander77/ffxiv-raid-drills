import { assert, test } from "vitest";
import { QUICK_SIZE, quickRound, readingMs, timerAt, weight, weighted } from "../../src/lib/quickRound";
import { ENGINE_FIGHTS } from "../fights";

test("a card you never saw or often got incorrect comes up more, and none drops out", () => {
  assert.equal(weight(undefined), 3);
  assert.isAbove(weight({ seen: 3, correct: 0 }), weight({ seen: 3, correct: 3 }));
  assert.equal(weight({ seen: 10, correct: 10 }), 0.3);
});

test("the weighted order keeps every card once, heavy ones first more often", () => {
  const list = [{ id: "a" }, { id: "b" }];
  const scores = { a: { seen: 9, correct: 9 } };
  let bFirst = 0;
  for (let i = 0; i < 200; i++) {
    const out = weighted(list, scores);
    assert.sameMembers(
      out.map((x) => x.id),
      ["a", "b"],
    );
    if (out[0].id === "b") bFirst++;
  }
  assert.isAbove(bFirst, 150, "b, never seen, weighs 3 against a's 0.3");
});

test.each(ENGINE_FIGHTS)("$id: a quick round has 12 different cards, or every card of a smaller fight", (fight) => {
  const size = Math.min(QUICK_SIZE, fight.learnCards.length + fight.timelineCards.length);
  const cards = quickRound(fight, {});
  assert.equal(cards.length, size);
  assert.equal(new Set(cards.map((c) => c.id)).size, size);
});

test("the quick round's reading time: about 4 words a second, at least 2 seconds", () => {
  assert.equal(readingMs(["one two three"]), 2000);
  assert.equal(readingMs(["one two three four five six", "seven eight nine ten"]), 2500);
});

test("the timer fills while you read, then drains while you decide, and is low in its last third", () => {
  const t = { readMs: 2000, decideMs: 6000 };
  assert.deepEqual(timerAt(t, 1000), { reading: true, fill: 0.5, low: false });
  assert.deepEqual(timerAt(t, 2000), { reading: false, fill: 1, low: false });
  assert.isTrue(timerAt(t, 7000).low);
  assert.equal(timerAt(t, 9000).fill, 0);
});
