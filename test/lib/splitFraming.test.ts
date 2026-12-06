// The Arena Split's framing moves on the fight clock: it eases over SPLIT_EASE seconds, holds while
// paused, and lands at once on a seek, on its first frame and with less motion.
import { assert, describe, test } from "vitest";
import { M11S } from "../../src/data/fights/m11s";
import {
  framingBetween,
  framingTransform,
  SEEK_GAP,
  SPLIT_EASE,
  SplitEase,
  SQUARE_FRAMING,
  sameFraming,
  splitFramingOf,
  splitViewOf,
} from "../../src/lib/splitFraming";

/** Your framed west platform. */
const WEST = { x: 30.5, y: 0, s: 1 };
/** The whole split, drawn smaller. */
const WHOLE = { x: 19, y: 19, s: 0.62 };
/** One frame of the clock at 60 frames a second, in seconds. */
const FRAME = 1 / 60;

/** Runs the clock from `from` to `to` (seconds) one frame at a time, toward `target`; returns the
    last frame shown. */
function runTo(ease: SplitEase, target: typeof WEST, from: number, to: number, step = FRAME) {
  let shown = ease.at(target, from, false);
  for (let t = from + step; t <= to + 1e-9; t += step) shown = ease.at(target, t, false);
  return shown;
}

/** True when `v` lies strictly between `a` and `b`. */
const between = (v: number, a: number, b: number): boolean => v > Math.min(a, b) && v < Math.max(a, b);

describe("framingBetween", () => {
  test("starts at the first frame, ends at the second, and lies between them midway", () => {
    assert.deepEqual(framingBetween(WHOLE, WEST, 0), WHOLE);
    assert.deepEqual(framingBetween(WHOLE, WEST, 1), WEST);
    const mid = framingBetween(WHOLE, WEST, 0.5);
    assert.isTrue(between(mid.x, WHOLE.x, WEST.x) && between(mid.y, WEST.y, WHOLE.y) && between(mid.s, WHOLE.s, WEST.s));
  });

  test("never runs past either end", () => {
    assert.deepEqual(framingBetween(WHOLE, WEST, -1), WHOLE);
    assert.deepEqual(framingBetween(WHOLE, WEST, 2), WEST);
  });
});

test("a frame is a CSS transform, and the square arena is not moved", () => {
  assert.equal(framingTransform(WEST), "translate(30.5px, 0px) scale(1)");
  assert.isTrue(sameFraming(SQUARE_FRAMING, { x: 0, y: 0, s: 1 }));
});

describe("SplitEase", () => {
  test("its first frame lands at once, as on a paused address inside the split", () => {
    const ease = new SplitEase();
    assert.isNull(ease.shown);
    assert.deepEqual(ease.at(WEST, 365, false), WEST);
    assert.deepEqual(ease.shown, WEST);
  });

  test("into the split, the view midway lies between the square arena and your platform", () => {
    const ease = new SplitEase();
    runTo(ease, SQUARE_FRAMING, 361, 361.8);
    const mid = runTo(ease, WEST, 361.8, 361.8 + SPLIT_EASE / 2);
    assert.isTrue(between(mid.x, 0, WEST.x), `x ${mid.x}`);
    assert.deepEqual(runTo(ease, WEST, 361.8 + SPLIT_EASE / 2, 361.8 + SPLIT_EASE + 0.1), WEST);
  });

  test("out of the split, the view midway lies between your platform and the square arena", () => {
    const ease = new SplitEase();
    runTo(ease, WEST, 479, 479.4);
    const mid = runTo(ease, SQUARE_FRAMING, 479.4, 479.4 + SPLIT_EASE / 2);
    assert.isTrue(between(mid.x, 0, WEST.x), `x ${mid.x}`);
    assert.deepEqual(runTo(ease, SQUARE_FRAMING, 479.4 + SPLIT_EASE / 2, 481), SQUARE_FRAMING);
  });

  test("a framing to a smaller scale lies between both scales midway", () => {
    const ease = new SplitEase();
    runTo(ease, WEST, 400, 401);
    const mid = runTo(ease, WHOLE, 401, 401 + SPLIT_EASE / 2);
    assert.isTrue(between(mid.s, WHOLE.s, WEST.s), `s ${mid.s}`);
  });

  test("it moves with the fight clock, not with the frames: at 2x it is done in half the frames", () => {
    const ease = new SplitEase();
    runTo(ease, SQUARE_FRAMING, 361, 361.8);
    // At 2x each frame moves the clock two frames' worth.
    assert.deepEqual(runTo(ease, WEST, 361.8, 361.8 + SPLIT_EASE, 2 * FRAME), WEST);
  });

  test("paused, the view holds where it is, and goes on when the clock does", () => {
    const ease = new SplitEase();
    runTo(ease, SQUARE_FRAMING, 361, 361.8);
    const mid = runTo(ease, WEST, 361.8, 362);
    for (let i = 0; i < 30; i++) assert.deepEqual(ease.at(WEST, 362, false), mid);
    assert.isTrue(ease.at(WEST, 362 + FRAME, false).x > mid.x);
  });

  test("a seek lands on the view at once, forward or back", () => {
    const ease = new SplitEase();
    runTo(ease, SQUARE_FRAMING, 355, 358);
    // The clock jumps 5 seconds into the split: the next frame sees the new view.
    ease.at(SQUARE_FRAMING, 363, false);
    assert.deepEqual(ease.at(WEST, 363, false), WEST);
    // And back out of it.
    ease.at(WEST, 358, false);
    assert.deepEqual(ease.at(SQUARE_FRAMING, 358, false), SQUARE_FRAMING);
  });

  test("a seek in the middle of a move ends it", () => {
    const ease = new SplitEase();
    runTo(ease, SQUARE_FRAMING, 361, 361.8);
    runTo(ease, WEST, 361.8, 362);
    assert.deepEqual(ease.at(WEST, 362 + SEEK_GAP + 0.1, false), WEST);
    // Back by a little is a seek too.
    runTo(ease, SQUARE_FRAMING, 362.7, 363);
    assert.deepEqual(ease.at(SQUARE_FRAMING, 362.9, false), SQUARE_FRAMING);
  });

  test("with less motion, it lands at once", () => {
    const ease = new SplitEase();
    runTo(ease, SQUARE_FRAMING, 361, 361.8);
    assert.deepEqual(ease.at(WEST, 361.8 + FRAME, true), WEST);
  });
});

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
