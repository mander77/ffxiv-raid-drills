import { round2 } from "../../../lib/geometry";

/** How far from the player a stack marker's arrows start and end, in arena units, along each
    diagonal. The player's mark is 4.8 across. The app's choice. */
const STACK_ARROW = { from: 7, to: 3.9 };
/** The four diagonals a stack marker's arrows come in along. */
const STACK_CORNERS = [
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
] as const;

interface StackMarkProps {
  x: number;
  y: number;
  /** How many times the stack hits, shown under the player. */
  n?: number;
}

/** A stack marker: four arrows from the corners pointing in at the player, as on the Stack icon. */
export function StackMark({ x, y, n }: StackMarkProps) {
  const { from, to } = STACK_ARROW;
  return (
    <g className="stackmk" transform={`translate(${round2(x)} ${round2(y)})`} aria-label="Stack marker">
      <title>Stack marker</title>
      {STACK_CORNERS.map(([dx, dy]) => (
        <g key={`${dx},${dy}`}>
          <line x1={dx * from} y1={dy * from} x2={dx * to} y2={dy * to} />
          <path d={`M${dx * to} ${dy * (to + 1.6)}V${dy * to}H${dx * (to + 1.6)}`} />
        </g>
      ))}
      {n != null && <text y={from + 0.4}>{n}</text>}
    </g>
  );
}
