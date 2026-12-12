import { type Ref, useImperativeHandle, useRef } from "react";
import { cn } from "@/lib/utils";
import { useArenaSizes } from "../../hooks/useArenaSizes";
import { setAttr } from "../../lib/dom";
import { dist, round2 } from "../../lib/geometry";
import type { Point } from "../../types";

interface TetherProps {
  portal: Point;
  to: Point;
  /** Whether the tether is stretched. By default, from its length and the fight's stretch distance. */
  stretched?: boolean;
  /** A tether that is never stretched: always red, named only "Tether". */
  fixed?: boolean;
  /** Another player's tether: drawn thinner and lighter, so yours reads first. */
  other?: boolean;
  /** The fight clock moves the player end on each frame through this handle. */
  ref?: Ref<TetherHandle>;
}

/** What the fight clock can do to a Tether, outside React, on each frame. */
export interface TetherHandle {
  /** Move its player end to `to`. */
  setEnd: (to: Point) => void;
}

/** A tether from its portal to a player: a solid cord on a light outline, red until it is long
    enough, then blue. Its name says which, for a screen reader, and its title shows on hover. */
export function Tether({ portal, to, stretched, fixed = false, other = false, ref }: TetherProps) {
  const halo = useRef<SVGLineElement>(null);
  const cord = useRef<SVGLineElement>(null);
  useImperativeHandle(
    ref,
    () => ({
      setEnd: (p) => {
        for (const line of [halo.current, cord.current]) {
          if (!line) continue;
          setAttr(line, "x2", p[0].toFixed(2));
          setAttr(line, "y2", p[1].toFixed(2));
        }
      },
    }),
    [],
  );
  const stretch = useArenaSizes().split?.tetherStretch ?? Number.POSITIVE_INFINITY;
  const isStretched = !fixed && (stretched ?? dist(portal, to) >= stretch);
  const ends = { x1: round2(portal[0]), y1: round2(portal[1]), x2: round2(to[0]), y2: round2(to[1]) };
  const name = fixed ? "Tether" : isStretched ? "Tether, stretched" : "Tether, not stretched";
  return (
    <g className={cn("tether", isStretched && "stretched", other && "other")} aria-label={name}>
      <title>{name}</title>
      <line ref={halo} className="halo" {...ends} />
      <line ref={cord} className="cord" {...ends} />
    </g>
  );
}
