import type { ReactNode } from "react";
import { addVec, dist, round2, unit } from "../../../lib/geometry";
import type { Point } from "../../../types";
import { pt } from "../svg";

/** A line stack's arrows, the app's choice for the picture: a pair every `spacing` units along the
    line, one from each edge pointing in at its middle line, as on the stack marker. Each runs from
    `from` to `to` of the half width out from the middle, with a head `head` units long. */
const LINE_STACK = { spacing: 15, from: 0.85, to: 0.3, head: 1.3 };

interface LineStackArrowsProps {
  from: Point;
  to: Point;
  /** The line's width, in arena units. */
  w: number;
}

/** The arrows of a line stack: pairs from both edges pointing in at its middle line. */
export function LineStackArrows({ from, to, w }: LineStackArrowsProps) {
  const { spacing, head } = LINE_STACK;
  const d = unit([to[0] - from[0], to[1] - from[1]]);
  const across: Point = [-d[1], d[0]];
  const pairs = Math.floor(dist(from, to) / spacing);
  const arrows: ReactNode[] = [];
  for (let i = 0; i < pairs; i++) {
    const mid = addVec(from, d, spacing * (i + 0.5));
    for (const side of [1, -1]) {
      const start = addVec(mid, across, (side * LINE_STACK.from * w) / 2);
      const end = addVec(mid, across, (side * LINE_STACK.to * w) / 2);
      // The head: two short strokes back from the tip, one to each side of the arrow.
      const back = addVec(end, across, side * head);
      const left = addVec(back, d, head),
        right = addVec(back, d, -head);
      arrows.push(
        <g key={`${i},${side}`}>
          <line x1={round2(start[0])} y1={round2(start[1])} x2={round2(end[0])} y2={round2(end[1])} />
          <path d={`M${pt(left)}L${pt(end)}L${pt(right)}`} />
        </g>,
      );
    }
  }
  return <g className="stackarrows">{arrows}</g>;
}
