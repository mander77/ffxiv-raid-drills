import { HEAD_HALF } from "../../../lib/drawSizes";
import { polar } from "../../../lib/geometry";
import type { Point } from "../../../types";
import { pt } from "../svg";

interface TurnProps {
  at: Point;
  r: number;
  from: number;
  to: number;
}

/** How far back from its tip a turn's arrowhead starts, in degrees of its arc. The app's choice,
    for the picture. */
const TURN_HEAD_DEG = 14;

/** The boss turning: an arc around him from his old facing to his new one, with an arrowhead at
    its end. A bright core on a dark outline, so it shows on the sand and on the dark floor
    between the platforms alike. */
export function Turn({ at, r, from, to }: TurnProps) {
  const dir = to >= from ? 1 : -1;
  const tip = polar(to, r, at);
  const base = to - dir * TURN_HEAD_DEG;
  const large = Math.abs(base - from) > 180 ? 1 : 0;
  const arc = `M${pt(polar(from, r, at))} A${r},${r} 0 ${large},${dir > 0 ? 1 : 0} ${pt(polar(base, r, at))}`;
  const head = `M${pt(tip)} L${pt(polar(base, r - HEAD_HALF, at))} L${pt(polar(base, r + HEAD_HALF, at))} Z`;
  return (
    <g className="turnarrow">
      <path className="halo" d={`${arc} ${head}`} />
      <path className="shaft" d={arc} />
      <path className="head" d={head} />
    </g>
  );
}
