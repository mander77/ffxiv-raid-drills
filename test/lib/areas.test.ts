import { assert, test } from "vitest";
import {
  crossCircle,
  cutOut,
  far,
  fullCircle,
  MIN_STRETCH,
  nearestTo,
  ray,
  rayArea,
  type Stretch,
  shownSpot,
  toEdge,
} from "../../src/lib/areas";
import { CENTER, dist, inPoly } from "../../src/lib/geometry";
import type { Point } from "../../src/types";

const close = (p: Point, q: Point): void => {
  assert.closeTo(p[0], q[0], 1e-9);
  assert.closeTo(p[1], q[1], 1e-9);
};

test("a ray is one unit long, clockwise from north", () => {
  close(ray(0), [0, -1]);
  close(ray(90), [1, 0]);
  close(ray(180), [0, 1]);
});

test("toEdge measures how far a ray runs before it leaves the arena", () => {
  assert.closeTo(toEdge(CENTER, 0), 50, 1e-9);
  assert.closeTo(toEdge([20, 50], 270), 20, 1e-9);
  assert.closeTo(toEdge(CENTER, 45), Math.SQRT2 * 50, 1e-9);
});

test("crossCircle gives the stretch of a ray inside a circle, or null when it misses", () => {
  const s = crossCircle(CENTER, 90, [70, 50], 5);
  assert.isNotNull(s);
  if (!s) return;
  assert.closeTo(s[0], 15, 1e-9);
  assert.closeTo(s[1], 25, 1e-9);
  assert.isNull(crossCircle(CENTER, 0, [70, 50], 5));
});

test("cutOut removes each circle from a ray, longest stretch first", () => {
  const parts: Stretch[] = cutOut([[0, 50]], CENTER, 90, [{ q: [70, 50], r: 5 }]);
  assert.deepEqual(
    parts.map(([lo, hi]) => [Math.round(lo), Math.round(hi)]),
    [
      [25, 50],
      [0, 15],
    ],
  );
  // A circle off the ray changes nothing.
  assert.deepEqual(cutOut([[0, 50]], CENTER, 0, [{ q: [70, 50], r: 5 }]), [[0, 50]]);
});

test("rayArea draws a ring all the way round as one shape with a hole", () => {
  const degs = Array.from({ length: 361 }, (_x, i) => i);
  const [ringShape, ...rest] = rayArea(CENTER, degs, () => [10, 20]);
  assert.lengthOf(rest, 0);
  const hole = ringShape.hole ?? [];
  assert.isNotEmpty(hole);
  // Between the edges, inside the outer one only; near the middle, inside both.
  assert.isTrue(inPoly([65, 50], ringShape.poly) && !inPoly([65, 50], hole));
  assert.isTrue(inPoly([55, 50], ringShape.poly) && inPoly([55, 50], hole));
});

test("rayArea splits an area where a ray has no stretch", () => {
  const degs = Array.from({ length: 91 }, (_x, i) => i);
  const pieces = rayArea(CENTER, degs, (d) => (d === 45 ? null : [0, 20]));
  assert.lengthOf(pieces, 2);
  for (const p of pieces) assert.isUndefined(p.hole);
});

test("nearestTo finds the nearest point that passes, on a half-unit grid", () => {
  const p = nearestTo([50, 50], (q) => q[0] >= 60.2, 50);
  assert.deepEqual(p, [60.5, 50]);
  assert.isNull(nearestTo([50, 50], () => false, 50));
});

test("nearestTo searches past the 100-unit arena when the half width says so", () => {
  const outside = (q: Point): boolean => q[0] < -2;
  assert.isNull(nearestTo([0, 50], outside, 50));
  assert.deepEqual(nearestTo([0, 50], outside, 55), [-2.5, 50]);
});

test("far is true at a distance of d or more", () => {
  assert.isTrue(far([0, 0], [3, 4], 5));
  assert.isFalse(far([0, 0], [3, 4], 5.1));
  assert.equal(dist([0, 0], [3, 4]), 5);
});

test("shownSpot keeps the ideal spot when it passes, or moves to the nearest one that does", () => {
  const ideal: Point = [50, 50];
  assert.strictEqual(
    shownSpot(ideal, () => true, 50),
    ideal,
  );
  assert.deepEqual(
    shownSpot(ideal, (q) => q[0] >= 60.2, 50),
    [60.5, 50],
  );
  // With no point that passes, it keeps the ideal spot.
  assert.strictEqual(
    shownSpot(ideal, () => false, 50),
    ideal,
  );
});

test("fullCircle gives 361 whole degrees once round, from its start, so a ring closes", () => {
  const degs = fullCircle();
  assert.lengthOf(degs, 361);
  assert.deepEqual([degs[0], degs[1], degs[360]], [0, 1, 360]);
  assert.deepEqual([fullCircle(45)[0], fullCircle(45)[360]], [45, 405]);
  // A ring all the way round is one shape with a hole.
  const ring = rayArea(CENTER, fullCircle(), () => [5, 10]);
  assert.lengthOf(ring, 1);
  assert.isDefined(ring[0].hole);
});

test("cutOut drops a stretch no longer than MIN_STRETCH", () => {
  assert.deepEqual(cutOut([[0, MIN_STRETCH]], CENTER, 0, []), []);
  assert.deepEqual(cutOut([[0, MIN_STRETCH + 0.01]], CENTER, 0, []), [[0, MIN_STRETCH + 0.01]]);
});
