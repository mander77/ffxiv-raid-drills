// The Arena Split's framing moves on the fight clock: it eases over SPLIT_EASE seconds, holds while
// paused, and lands at once on a seek, on its first frame and with less motion. What a split
// arena frames runs on the made-up test fight; M11S's own split is in
// test/data/fights/m11s/splitFraming.test.ts.
import { assert, describe, test } from "vitest";
import {
  framingBetween,
  framingTransform,
  portalEdgeOf,
  portalHalf,
  SEEK_GAP,
  SPLIT_EASE,
  SplitEase,
  type SplitSizes,
  SQUARE_FRAMING,
  sameFraming,
  shownX,
  splitFramingOf,
  splitViewOf,
} from "../../src/lib/splitFraming";
import { TEST_FIGHT } from "../fixtures/testFight";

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

const SPLIT = TEST_FIGHT.arena.split;

test("spots on one platform frame it; spots no framed platform holds, or none, show the whole split", () => {
  // The test fight's west platform runs from x 10 to 40, the east one from 60 to 90, its portals
  // 5 units past them.
  assert.equal(splitViewOf([[20, 50]], SPLIT), "west");
  assert.equal(splitViewOf([[80, 50]], SPLIT), "east");
  assert.equal(
    splitViewOf(
      [
        [5, 50],
        [95, 50],
      ],
      SPLIT,
    ),
    "whole",
  );
  assert.equal(splitViewOf([], SPLIT), "whole");
  // Near the boss both framings hold the spot: the side it leans to wins.
  assert.equal(splitViewOf([[48, 50]], SPLIT), "west");
  assert.equal(splitViewOf([[52, 50]], SPLIT), "east");
  // A fight with no split.
  assert.equal(splitViewOf([[20, 50]], undefined), "whole");
});

/** A made-up split wider than the square arena: its platforms reach past 0 and 100. */
const WIDE: SplitSizes = { platformX: { west: [-15, 35], east: [65, 115] }, halfWidth: 65, portalOut: 5, tetherStretch: 20 };

test("a framed platform keeps the square arena's size and slides; a wide split is drawn smaller", () => {
  const west = splitFramingOf(WIDE, "west", 0);
  assert.deepEqual([west.y, west.s], [0, 1]);
  assert.isAbove(west.x, 0, "the west platform slides east");
  assert.deepEqual(splitFramingOf(WIDE, "east", 0), { x: -west.x, y: 0, s: 1 }, "the east platform slides the other way");
  const whole = splitFramingOf(WIDE, "whole", 0);
  assert.isBelow(whole.s, 1);
  assert.equal(whole.x, whole.y, "drawn smaller about the arena's center");
  // Portals past a wall zoom the framed platform out, about the arena's middle row.
  const out = splitFramingOf(WIDE, "west", 12.5);
  assert.isBelow(out.s, 1);
  assert.isAbove(out.y, 0);
  assert.isBelow(out.x, west.x);
  // The test fight's platforms slide toward each other, mirrored.
  if (!SPLIT) throw new Error("no split");
  const testWest = splitFramingOf(SPLIT, "west", 0);
  assert.deepEqual(splitFramingOf(SPLIT, "east", 0), { x: -testWest.x, y: 0, s: 1 });
});

describe("portalEdgeOf", () => {
  // The framed west platform shows the arena from x -30.5 to 69.5.
  const shown = shownX(WEST);

  test("a framing shows the floor's width, 0 to 100 of the picture, in arena units", () => {
    assert.deepEqual(shown, [-30.5, 69.5]);
    assert.deepEqual(shownX(SQUARE_FRAMING), [0, 100]);
  });

  test("a portal off the picture gets a mark just inside the edge, on the tether's line", () => {
    const edge = portalEdgeOf([130, 80], [20, 40], shown);
    assert.isNotNull(edge);
    assert.equal(edge?.half, "south");
    const [x, y] = edge?.at ?? [];
    assert.isTrue(x < 69.5 && x > 60, "just inside the east edge");
    assert.approximately(y, 40 + (40 * (x - 20)) / 110, 0.01, "on the line from the player to the portal");
    assert.equal(portalEdgeOf([-40, 20], [60, 60], shownX({ x: -30.5, y: 0, s: 1 }))?.half, "north");
  });

  test("no mark while the portal is on the picture, or while the player is off it too", () => {
    assert.isNull(portalEdgeOf([-20, 30], [20, 40], shown), "the portal shows itself");
    assert.isNull(portalEdgeOf([130, 30], [69, 40], shown), "the player is past the mark");
  });

  test("the half is north above the arena's middle row, south below it", () => {
    assert.equal(portalHalf([0, 37.5]), "north");
    assert.equal(portalHalf([0, 62.5]), "south");
  });
});
