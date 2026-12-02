// Drawing sizes the arena's pieces share, in arena units.

import { DEG } from "../../lib/geometry";
import type { Point } from "../../types";

/** How far inside its true edge a safe ring is drawn, in arena units. The scythe's safe edge is
    5 yalms, the same as the boss's hitbox ring, so without this the green ring would hide under
    it. Inside, not outside, so the ring never makes the safe ground look bigger than it is. */
export const SAFE_INSET = 1.6;

/* ---------- a rock, drawn at the size it blocks ---------- */

/** A rock's outline for a rock that blocks out to radius 1: ten corners, each a little past 1, so
    every edge stays outside the circle it blocks. Shape scales it by the fight's rock radius, so
    the rock you see is never smaller than the rock that blocks, and at most 12% bigger. */
export const ROCK_OUTLINE: readonly Point[] = (
  [
    [0, 1.1],
    [38, 1.07],
    [70, 1.12],
    [108, 1.08],
    [145, 1.11],
    [180, 1.07],
    [215, 1.12],
    [250, 1.08],
    [288, 1.1],
    [325, 1.07],
  ] as const
).map(([deg, r]): Point => [r * Math.sin(deg * DEG), -r * Math.cos(deg * DEG)]);

/** Where the cracks of a cracked rock meet, a hair off the middle. */
const CRACK_MIDDLE: Point = [0.05, -0.04];
/** The corners of ROCK_OUTLINE the four cracks run out to. */
const CRACK_ENDS = [0, 3, 5, 8] as const;
/** How far each piece of a cracked rock shifts out from the middle, for a rock of radius 1. */
const CRACK_SHIFT = 0.05;

/** A jagged crack from CRACK_MIDDLE out to corner `end` of the outline: two kinks on the way. */
function crack(end: number): Point[] {
  const [x, y] = ROCK_OUTLINE[end],
    [mx, my] = CRACK_MIDDLE;
  const len = Math.hypot(x - mx, y - my),
    nx = -(y - my) / len,
    ny = (x - mx) / len;
  return [
    [mx + (x - mx) * 0.35 + nx * 0.09, my + (y - my) * 0.35 + ny * 0.09],
    [mx + (x - mx) * 0.7 - nx * 0.07, my + (y - my) * 0.7 - ny * 0.07],
  ];
}

/** A cracked rock: ROCK_OUTLINE split by four jagged cracks into four pieces, each shifted a
    hair out from the middle. Every cracked rock looks the same. */
export const CRACKED_ROCK: readonly (readonly Point[])[] = CRACK_ENDS.map((from, i) => {
  const to = CRACK_ENDS[(i + 1) % CRACK_ENDS.length];
  const corners: Point[] = [];
  for (let k = from; k !== to; k = (k + 1) % ROCK_OUTLINE.length) corners.push(ROCK_OUTLINE[k]);
  corners.push(ROCK_OUTLINE[to]);
  const piece = [CRACK_MIDDLE, ...crack(from), ...corners, ...crack(to).reverse()];
  // Out from the middle, toward the middle of the piece's own corners.
  const [sx, sy] = corners.reduce(([a, b], [x, y]) => [a + x, b + y], [0, 0]),
    len = Math.hypot(sx, sy);
  return piece.map(([x, y]): Point => [x + (sx / len) * CRACK_SHIFT, y + (sy / len) * CRACK_SHIFT]);
});

/** How long the arrowhead of an aim is, and how wide each side of it is, in arena units. The
    app's choice, for the picture. A turn's arrowhead is as wide. */
export const HEAD_LEN = 4.2;
export const HEAD_HALF = 2.8;
