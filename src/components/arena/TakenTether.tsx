import type { Ref } from "react";
import type { Point, TakeTether } from "../../types";
import { Shape } from "./Shape";
import { Tether, type TetherHandle } from "./Tether";

interface TakenTetherProps {
  tether: TakeTether;
  /** Where its player end is: its rock, or the player who took it (takeTetherEnd). */
  to: Point;
  /** Another player's tether: drawn thinner and lighter, so yours reads first. */
  other?: boolean;
  /** The fight clock shows and hides it through this group. */
  ref?: Ref<SVGGElement>;
  /** The fight clock moves the cord's player end on each frame through this handle. */
  cordRef?: Ref<TetherHandle>;
}

/** A tether a player takes, with its portal: from the portal to its rock, or to the player who
    took it. It is never shown as stretched. */
export function TakenTether({ tether, to, other = false, ref, cordRef }: TakenTetherProps) {
  return (
    <g ref={ref}>
      <Shape overlay={tether.portal} />
      <Tether ref={cordRef} portal={[tether.portal.x, tether.portal.y]} to={to} fixed other={other} />
    </g>
  );
}
