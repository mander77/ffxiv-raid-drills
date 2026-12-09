import { MARK_HALF, YOU_EDGE, YOU_GLOW } from "../../lib/drawSizes";
import { round2 } from "../../lib/geometry";
import { markJobType, partyOf } from "../../lib/party";
import type { Role } from "../../types";
import { Shape } from "./Shape";

/** The square of a mark at 0,0, which the glow and its edge go round. */
const SQUARE = { x: -MARK_HALF, y: -MARK_HALF, width: MARK_HALF * 2, height: MARK_HALF * 2, rx: 0.9 };

export interface YouMarkProps {
  /** Your role: the mark's name and colour. */
  you: Role;
  x: number;
  y: number;
}

/** Your own mark: the same mark as the other players', in a white glow with a thin dark edge, so
    you find it at a glance, on the floor and over the void. The glow and its edge are strokes round
    the square, under it, so only their outer half shows. Every arena draws you with it: the live
    arena, the fight clock and the still pictures. */
export function YouMark({ you, x, y }: YouMarkProps) {
  return (
    <g className="you" transform={`translate(${round2(x)} ${round2(y)})`}>
      <rect className="youedge" {...SQUARE} strokeWidth={(YOU_GLOW + YOU_EDGE) * 2} />
      <rect className="youglow" {...SQUARE} strokeWidth={YOU_GLOW * 2} />
      <Shape overlay={{ t: "mark", x: 0, y: 0, label: you, jobType: markJobType(partyOf(you).jobType) }} />
    </g>
  );
}
