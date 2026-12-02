import { addVec, unit } from "../../../lib/geometry";
import type { Point } from "../../../types";
import { pt } from "../svg";

interface PushProps {
  from: Point;
  to: Point;
}

/** The half widths of a knockback's arrow, its shaft and its head, and the length of its head, in
    arena units. The app's choice, for the picture. */
const PUSH_SHAFT_HALF = 1.3;
const PUSH_HEAD_HALF = 3;
const PUSH_HEAD_LEN = 3.6;

/** Where a knockback pushes you: a wide, hollow arrow from `from` to `to`, like the push in the
    knockback icons (icons.tsx, rule 5). A thin arrow is a move you make; this one throws you. */
export function Push({ from, to }: PushProps) {
  const d = unit([to[0] - from[0], to[1] - from[1]]);
  const across: Point = [-d[1], d[0]];
  const back = addVec(to, d, -PUSH_HEAD_LEN);
  const at = (p: Point, w: number): Point => addVec(p, across, w);
  const pts = [
    at(from, PUSH_SHAFT_HALF),
    at(back, PUSH_SHAFT_HALF),
    at(back, PUSH_HEAD_HALF),
    to,
    at(back, -PUSH_HEAD_HALF),
    at(back, -PUSH_SHAFT_HALF),
    at(from, -PUSH_SHAFT_HALF),
  ];
  return <polygon className="push" points={pts.map(pt).join(" ")} />;
}
