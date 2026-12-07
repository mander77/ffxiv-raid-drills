import type { Ref } from "react";
import { round2 } from "../../lib/geometry";
import type { PortalEdge as Edge } from "../../lib/splitFraming";

export interface PortalEdgeProps {
  /** Where the mark stands, or null to draw it hidden (the fight clock moves it, see Runner). */
  at: Edge["at"] | null;
  /** The half of the arena your portal is in. */
  half: Edge["half"];
  /** The group the fight clock moves on each frame. */
  ref?: Ref<SVGGElement>;
}

/** Your tether's portal when it is off the picture: a portal at the picture's edge, where your
    tether leaves it, with N or S for the half of the arena the portal is in. */
export function PortalEdge({ at, half, ref }: PortalEdgeProps) {
  const name = `Your portal, ${half} half`;
  return (
    <g
      ref={ref}
      className="portal portal-edge"
      aria-label={name}
      transform={at ? `translate(${round2(at[0])} ${round2(at[1])})` : undefined}
      style={at ? undefined : { display: "none" }}
    >
      <title>{name}</title>
      <ellipse rx={2.2} ry={6} />
      <text>{half === "north" ? "N" : "S"}</text>
    </g>
  );
}
