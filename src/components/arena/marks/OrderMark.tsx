import { round2 } from "../../../lib/geometry";

/** The badge's radius, in arena units. The app's choice: small, like a subscript, next to a
    player mark (4.8 units across). */
export const ORDER_R = 1.7;

interface OrderMarkProps {
  x: number;
  y: number;
  /** When its piece goes off, 1 first. "?" when the picture does not know. */
  n: number | "?";
}

/** An order number: a small dark badge with its number, beside the piece it numbers. */
export function OrderMark({ x, y, n }: OrderMarkProps) {
  const name = n === "?" ? "Order unknown" : `Order ${n}`;
  return (
    <g className="ordermk" transform={`translate(${round2(x)} ${round2(y)})`} aria-label={name}>
      <title>{name}</title>
      <circle r={ORDER_R} />
      <text>{n}</text>
    </g>
  );
}
