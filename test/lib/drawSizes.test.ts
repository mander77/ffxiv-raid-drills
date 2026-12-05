import { assert, test } from "vitest";
import {
  BURNING_CRACKS,
  BURST_STREAKS,
  BURSTING_ROCK,
  CRACKED_ROCK,
  ROCK_OUTLINE,
  SAFE_INSET,
  TARGET_R,
  WEAPON_BADGE_R,
} from "../../src/lib/drawSizes";

const radius = ([x, y]: readonly [number, number]): number => Math.hypot(x, y);

test("the rock you see is never smaller than the rock that blocks, and at most 12% bigger", () => {
  assert.lengthOf(ROCK_OUTLINE, 10);
  for (const p of ROCK_OUTLINE) {
    assert.isAbove(radius(p), 1);
    assert.isAtMost(radius(p), 1.12 + 1e-9);
  }
});

test("a cracked rock is four pieces, a burning rock six glowing cracks, and a bursting rock flies apart", () => {
  assert.lengthOf(CRACKED_ROCK, 4);
  assert.lengthOf(BURNING_CRACKS, 6);
  assert.lengthOf(BURSTING_ROCK, 4);
  assert.lengthOf(BURST_STREAKS, 8);
  // Each bursting piece's middle is farther out than the cracked piece it comes from.
  const middle = (piece: readonly (readonly [number, number])[]): [number, number] => [
    piece.reduce((n, p) => n + p[0], 0) / piece.length,
    piece.reduce((n, p) => n + p[1], 0) / piece.length,
  ];
  for (const [i, piece] of CRACKED_ROCK.entries()) assert.isAbove(radius(middle(BURSTING_ROCK[i])), radius(middle(piece)));
});

test("the shared drawing sizes are positive arena units", () => {
  for (const n of [SAFE_INSET, TARGET_R, WEAPON_BADGE_R]) assert.isAbove(n, 0);
});
