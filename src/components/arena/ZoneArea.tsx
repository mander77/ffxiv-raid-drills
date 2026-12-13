import { useId } from "react";
import { round2 } from "../../lib/geometry";
import type { CircleZone, Point, PolyShape, RectZone, ZoneLook, ZoneShape } from "../../types";

/** A closed outline as SVG path data. */
const outline = (pts: readonly Point[]): string => `M${pts.map((p) => `${round2(p[0])},${round2(p[1])}`).join("L")}Z`;

export interface ZoneAreaProps {
  zone: ZoneShape;
  /** The colour of the area (see ZoneLook). */
  look: ZoneLook;
  /** Only the outline, with no fill: drawn again over the players' marks and the waymarks, so an
      area with players standing in it still shows its edge. */
  edge?: boolean;
}

/** A zone's area on the arena: a circle, a rectangle or a polygon, in its colour. A zone decided by
    a rule draws its `show` shapes, each in its own look if it has one, with its `holes` cut out:
    each hole's edge is drawn where it crosses the area. */
export function ZoneArea({ zone: z, look, edge = false }: ZoneAreaProps) {
  const id = useId();
  if (!("fn" in z)) return <ShapeOf shape={z} className={edge ? `zone ${look} edge` : `zone ${look}`} />;
  const shapes = z.show.map((sh, i) => (
    // biome-ignore lint/suspicious/noArrayIndexKey: the shapes of a zone never change order.
    <ZoneArea key={i} zone={sh} look={sh.look ?? look} edge={edge} />
  ));
  if (!z.holes?.length) return <>{shapes}</>;
  return (
    <>
      <defs>
        {/* What stays of the area: all of it but the holes. */}
        <mask id={`${id}-holes`} maskUnits="userSpaceOnUse" x={-50} y={-50} width={200} height={200}>
          <rect x={-50} y={-50} width={200} height={200} fill="white" />
          {z.holes.map((h, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: the holes of a zone never change order.
            <ShapeOf key={i} shape={h} fill="black" />
          ))}
        </mask>
        {/* The area itself, so a hole's edge shows only where the hole cuts it. */}
        <clipPath id={`${id}-area`}>
          {z.show.map((sh, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: the shapes of a zone never change order.
            <ShapeOf key={i} shape={sh} />
          ))}
        </clipPath>
      </defs>
      <g mask={`url(#${id}-holes)`}>{shapes}</g>
      <g clipPath={`url(#${id}-area)`}>
        {z.holes.map((h, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: the holes of a zone never change order.
          <ShapeOf key={i} shape={h} className={edge ? `zone ${look} edge` : `zone ${look} cut`} />
        ))}
      </g>
    </>
  );
}

interface ShapeOfProps {
  shape: CircleZone | RectZone | PolyShape;
  className?: string;
  /** A fill of its own, for a shape in a mask. */
  fill?: string;
}

/** One shape as its SVG element. */
function ShapeOf({ shape: z, className, fill }: ShapeOfProps) {
  // A ring: the outer edge and the hole in one path. The even-odd rule leaves the hole empty.
  if ("poly" in z && z.hole)
    return <path className={className} fill={fill} d={`${outline(z.poly)} ${outline(z.hole)}`} fillRule="evenodd" />;
  if ("poly" in z)
    return <polygon className={className} fill={fill} points={z.poly.map((p) => `${round2(p[0])},${round2(p[1])}`).join(" ")} />;
  if ("c" in z) return <circle className={className} fill={fill} cx={round2(z.c[0])} cy={round2(z.c[1])} r={z.r} />;
  return (
    <rect
      className={className}
      fill={fill}
      x={round2(z.rect[0])}
      y={round2(z.rect[1])}
      width={round2(z.rect[2] - z.rect[0])}
      height={round2(z.rect[3] - z.rect[1])}
    />
  );
}
