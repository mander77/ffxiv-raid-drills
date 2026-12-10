import { assert, test } from "vitest";
import { ARENA_ASPECT, ARENA_VIEW, FLOOR_SIDE, FLOOR_TOP, sideColumnHeight, WAYMARKS } from "../../src/lib/arenaView";

test("the picture holds the 100 by 100 floor, with room around it", () => {
  assert.isBelow(ARENA_VIEW.x, 0);
  assert.isAbove(ARENA_VIEW.x + ARENA_VIEW.width, 100);
  assert.equal(ARENA_ASPECT, ARENA_VIEW.width / ARENA_VIEW.height);
  // The floor's top is in container units, a share of the picture's width: 6 of 108 units.
  assert.equal(FLOOR_TOP, `${(6 / 108) * 100}cqw`);
  assert.equal(FLOOR_SIDE, `${(4 / 108) * 100}%`);
});

test("eight waymarks, A to D round and 1 to 4 square, all on the floor", () => {
  assert.deepEqual(
    WAYMARKS.map((w) => w.id),
    ["A", "B", "C", "D", "1", "2", "3", "4"],
  );
  for (const w of WAYMARKS) {
    assert.equal(w.sq, /\d/.test(w.id));
    assert.isTrue(w.x > 0 && w.x < 100 && w.y > 0 && w.y < 100);
  }
});

test("a side column is never shorter than the floor", () => {
  // happy-dom drops a max() style, so the rule is checked as text. The floor is 100 of the
  // picture's 108 units across, and as tall as it is wide.
  const floor = `${(100 / 108) * 100}cqw`;
  assert.equal(sideColumnHeight(576), `max(${floor}, calc(576px - ${(6 / 108) * 100}cqw))`);
  assert.equal(sideColumnHeight(undefined), floor);
});
