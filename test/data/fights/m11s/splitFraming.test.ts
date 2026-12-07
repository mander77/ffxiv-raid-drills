// What M11S's Arena Split frames: its platforms and the framing of each.
import { assert, test } from "vitest";
import { M11S } from "../../../../src/data/fights/m11s";
import { splitFramingOf, splitViewOf } from "../../../../src/lib/splitFraming";

const SPLIT = M11S.arena.split;

test("spots on one platform frame it; spots on both, or none, show the whole split", () => {
  // The west platform runs from x -15 to 35, the east one from 65 to 115.
  assert.equal(splitViewOf([[10, 20]], SPLIT), "west");
  assert.equal(
    splitViewOf(
      [
        [-14, 95],
        [33, 5],
      ],
      SPLIT,
    ),
    "west",
  );
  assert.equal(splitViewOf([[90, 50]], SPLIT), "east");
  assert.equal(
    splitViewOf(
      [
        [10, 20],
        [90, 20],
      ],
      SPLIT,
    ),
    "whole",
  );
  assert.equal(splitViewOf([], SPLIT), "whole");
  // Near the boss both framings hold the spot: the side it leans to wins.
  assert.equal(splitViewOf([[52, 50]], SPLIT), "east");
  // A fight with no split.
  assert.equal(splitViewOf([[10, 20]], undefined), "whole");
});

test("a framed platform keeps the square arena's size and slides; the whole split is drawn smaller", () => {
  if (!SPLIT) throw new Error("no split");
  assert.deepEqual(splitFramingOf(SPLIT, "west", 0), { x: 30.5, y: 0, s: 1 });
  assert.deepEqual(splitFramingOf(SPLIT, "east", 0), { x: -30.5, y: 0, s: 1 });
  assert.deepEqual(splitFramingOf(SPLIT, "whole", 0), { x: 19, y: 19, s: 0.62 });
  // Portals 12.5 units past a wall zoom the framed platform out.
  assert.deepEqual(splitFramingOf(SPLIT, "west", 12.5), { x: 23.18, y: 12, s: 0.76 });
});
