import { cn } from "@/lib/utils";
import { useArenaSizes } from "../../hooks/useArenaSizes";
import { dist, round2 } from "../../lib/geometry";
import type { Point } from "../../types";

interface TetherProps {
  portal: Point;
  /** The player end: the player's mark. */
  to: Point;
  /** Where the player stands, when their mark is drawn a little off it (spreadMarks): the
      tether stretches by it. `to` by default. */
  stands?: Point;
  /** Whether the tether is stretched. By default, from its length and the fight's stretch distance. */
  stretched?: boolean;
  /** A tether that is never stretched: always red, named only "Tether". */
  fixed?: boolean;
  /** Another player's tether: drawn thinner and lighter, so yours reads first. */
  other?: boolean;
}

/** A tether from its portal to a player: a solid cord on a light outline, red until it is long
    enough, then blue. Its name says which, for a screen reader, and its title shows on hover. */
export function Tether({ portal, to, stands = to, stretched, fixed = false, other = false }: TetherProps) {
  const stretch = useArenaSizes().split?.tetherStretch ?? Number.POSITIVE_INFINITY;
  const isStretched = !fixed && (stretched ?? dist(portal, stands) >= stretch);
  const ends = { x1: round2(portal[0]), y1: round2(portal[1]), x2: round2(to[0]), y2: round2(to[1]) };
  const name = fixed ? "Tether" : isStretched ? "Tether, stretched" : "Tether, not stretched";
  return (
    <g className={cn("tether", isStretched && "stretched", other && "other")} aria-label={name}>
      <title>{name}</title>
      <line className="halo" {...ends} />
      <line className="cord" {...ends} />
    </g>
  );
}
