import { assert, test } from "vitest";
import { dist } from "../../src/lib/geometry";
import { spreadSpots } from "../../src/lib/spread";
import type { Point } from "../../src/types";

const everywhere = (): boolean => true;

test("each player takes their first preferred spot that is free", () => {
  const spots = spreadSpots(["A", "B"], { A: [[20, 50]], B: [[80, 50]] }, everywhere, 15);
  assert.deepEqual(spots, { A: [20, 50], B: [80, 50] });
});

test("a spot taken or too close goes to the next preference, then to the free spot nearest the first", () => {
  const spots = spreadSpots(
    ["A", "B", "C"],
    {
      A: [[50, 50]],
      B: [
        [55, 50],
        [50, 80],
      ],
      C: [[52, 50]],
    },
    everywhere,
    15,
  );
  assert.deepEqual(spots.B, [50, 80], "B's first choice is in A's spread");
  for (const [p, q] of [
    [spots.A, spots.C],
    [spots.B, spots.C],
  ] as [Point, Point][])
    assert.isAtLeast(dist(p, q), 15, "C goes a spread from both");
  assert.isBelow(dist(spots.C, [52, 50]), 17, "C stays near their first choice");
});

test("spots keep off the arena's edge, out of `taken` and inside the open ground", () => {
  const spots = spreadSpots(["A"], { A: [[0, 50]] }, (p) => p[1] <= 50, 15, [[10, 40]]);
  assert.isAtLeast(spots.A[0], 2.5, "all of the mark shows");
  assert.isAtLeast(dist(spots.A, [10, 40]), 15);
  assert.isAtMost(spots.A[1], 50);
});

test("with no free spot at all, a player takes their first choice", () => {
  assert.deepEqual(
    spreadSpots(["A"], { A: [[50, 50]] }, () => false, 15),
    { A: [50, 50] },
  );
});
