import { HEAD_HALF, HEAD_LEN } from "../../../lib/drawSizes";
import { unit } from "../../../lib/geometry";
import type { Point } from "../../../types";
import { pt } from "../svg";

interface AimProps {
  from: Point;
  to: Point;
}

/** An arrow from a cone's source along its middle, so a wide cone shows where it comes from. It
    is drawn twice: a light outline first, so it stands out on the cone, then the arrow. */
export function Aim({ from, to }: AimProps) {
  const d = unit([to[0] - from[0], to[1] - from[1]]);
  const back: Point = [to[0] - d[0] * HEAD_LEN, to[1] - d[1] * HEAD_LEN];
  const side = (s: number): Point => [back[0] - d[1] * HEAD_HALF * s, back[1] + d[0] * HEAD_HALF * s];
  const shaft = `M${pt(from)} L${pt(back)}`;
  const head = `M${pt(to)} L${pt(side(1))} L${pt(side(-1))} Z`;
  return (
    <g className="aim">
      <path className="halo" d={`${shaft} ${head}`} />
      <path className="shaft" d={shaft} />
      <path className="head" d={head} />
    </g>
  );
}
