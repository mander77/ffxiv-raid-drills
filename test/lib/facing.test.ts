import { assert, test } from "vitest";
import { FACE_HALF, FACE_IN, FACE_OUT, MARK_HALF, YOU_HALF } from "../../src/lib/drawSizes";
import { coversFacing, FACE_CLEAR, type FacingBoss, facingArrow, facingAsked } from "../../src/lib/facing";
import type { Point, Step } from "../../src/types";

const RING = 10;
const EAST: FacingBoss = { x: 50, y: 50, f: 90 };
const STEP: Step = { question: "Which way does he face?", answer: ["East."], facing: true };

const near = (a: Point, b: Point): boolean => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-9;

test("the boss counts as asked about only while a facing step is asked and he faces a way", () => {
  assert.deepEqual(facingAsked(STEP, EAST), EAST);
  assert.isNull(facingAsked({ ...STEP, facing: undefined }, EAST), "a step about something else");
  assert.isNull(facingAsked(undefined, EAST), "every step answered");
  assert.isNull(facingAsked(STEP, { x: 50, y: 50, f: null }), "he faces no way yet");
  assert.isNull(facingAsked(STEP, null), "no boss");
});

test("the arrow is the one on his ring: its tip out past the ring where he faces, its base across it", () => {
  const [tip, left, right] = facingArrow(EAST, RING);
  assert.ok(near(tip, [50 + RING + FACE_OUT, 50]), "the tip, east of him");
  assert.ok(near(left, [50 + RING - FACE_IN, 50 - FACE_HALF]), "the base, north of his line");
  assert.ok(near(right, [50 + RING - FACE_IN, 50 + FACE_HALF]), "the base, south of his line");
  const [north] = facingArrow({ ...EAST, f: 0 }, RING);
  assert.ok(near(north, [50, 50 - RING - FACE_OUT]), "facing north, the tip is north of him");
});

test("a mark on the arrow, or close to it, hides it; a mark clear of it does not", () => {
  const tipX = 50 + RING + FACE_OUT;
  assert.isTrue(coversFacing([tipX, 50], EAST, RING), "on the tip");
  assert.isTrue(coversFacing([tipX + MARK_HALF + FACE_CLEAR - 0.1, 50], EAST, RING), "just within the clear space past the tip");
  assert.isFalse(coversFacing([tipX + MARK_HALF + FACE_CLEAR + 0.1, 50], EAST, RING), "just past it");
  assert.isFalse(coversFacing([50 - RING, 50], EAST, RING), "behind him");
  assert.isFalse(coversFacing([50 + RING, 50 + 12], EAST, RING), "at his side");
});

test("your mark counts with its glow, which reaches past a plain mark", () => {
  const at: Point = [50 + RING + FACE_OUT + MARK_HALF + FACE_CLEAR + (YOU_HALF - MARK_HALF) / 2, 50];
  assert.isFalse(coversFacing(at, EAST, RING));
  assert.isTrue(coversFacing(at, EAST, RING, YOU_HALF));
});
