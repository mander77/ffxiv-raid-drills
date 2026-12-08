// The arrow on the boss's ring that shows where he faces, and the player marks that would hide
// it. While a step asks about his facing (Step.facing), the marks over the arrow fade, so it shows:
// the tanks rest in front of him, right where it points.

import type { Boss, Point, Step } from "../types";
import { FACE_HALF, FACE_IN, FACE_OUT, MARK_HALF } from "./drawSizes";
import { DEG } from "./geometry";

/** How close a mark may come to the arrow before it hides it, in arena units: a small arrow tucked
    against the marks does not read, even when none covers it. The app's choice. */
export const FACE_CLEAR = 1;

// TS note: `Boss & { f: number }` is an intersection: a Boss whose facing is surely a number.
export type FacingBoss = Boss & { f: number };

/** The boss, while the step asked is about the way he faces and he faces a way. Else null. */
export function facingAsked(step: Step | undefined, boss: Boss | null): FacingBoss | null {
  return step?.facing && boss && boss.f != null ? { ...boss, f: boss.f } : null;
}

/** The arrow on his ring as a triangle in arena units: its tip, then its base corners. The same
    one BossMark draws, around his hitbox ring of radius `ring`. */
export function facingArrow(boss: FacingBoss, ring: number): Point[] {
  const sin = Math.sin(boss.f * DEG),
    cos = Math.cos(boss.f * DEG);
  // A point of the arrow drawn as he faces north, turned clockwise to his facing.
  const turned = (x: number, y: number): Point => [boss.x + x * cos - y * sin, boss.y + x * sin + y * cos];
  return [turned(0, -(ring + FACE_OUT)), turned(-FACE_HALF, -(ring - FACE_IN)), turned(FACE_HALF, -(ring - FACE_IN))];
}

/** Whether a square of half side `half` around `at` (a player's mark) hides the arrow: covers part
    of it, or comes within FACE_CLEAR of it. Two convex shapes do not overlap when the line along
    one edge's normal keeps them apart. */
export function coversFacing(at: Point, boss: FacingBoss, ring: number, half = MARK_HALF): boolean {
  const arrow = facingArrow(boss, ring);
  const h = half + FACE_CLEAR;
  const square: Point[] = [
    [at[0] - h, at[1] - h],
    [at[0] + h, at[1] - h],
    [at[0] + h, at[1] + h],
    [at[0] - h, at[1] + h],
  ];
  const normals = [arrow, square].flatMap((shape) =>
    shape.map((p, i): Point => {
      const q = shape[(i + 1) % shape.length];
      return [q[1] - p[1], p[0] - q[0]];
    }),
  );
  const span = (shape: readonly Point[], n: Point): [number, number] => {
    const along = shape.map((p) => p[0] * n[0] + p[1] * n[1]);
    return [Math.min(...along), Math.max(...along)];
  };
  return normals.every((n) => {
    const [a0, a1] = span(arrow, n),
      [s0, s1] = span(square, n);
    return a0 < s1 && s0 < a1;
  });
}
