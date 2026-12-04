import { round2 } from "../../../lib/geometry";

/** A meteor marker's meteor: its middle, its size and the length of its flame. The app's choice:
    a small badge on the top right corner of the player's mark (4.8 units across), so it reads as
    part of that mark, as an order number sits on the edge of its circle. */
const METEOR = { x: 2.5, y: -2.5, r: 1.5, flame: 5 };
/** The comet's tail behind the meteor, as [along, across] pairs: `along` in flame lengths out
    behind the meteor's middle, `across` in meteor radii. It narrows to a point, with a tongue
    on each side, so it reads as a comet even when small. */
const FLAME = [
  [0, 1],
  [0.6, 0.95],
  [0.45, 0.4],
  [1, 0],
  [0.45, -0.4],
  [0.6, -0.95],
  [0, -1],
] as const;

interface MeteorMarkProps {
  x: number;
  y: number;
}

/** A meteor marker: a small meteor on the corner of the player's mark, with its flame behind it.
    A light rim keeps it clear on the sand and on the boss. */
export function MeteorMark({ x, y }: MeteorMarkProps) {
  const { x: mx, y: my, r, flame } = METEOR;
  // The flame runs on away from the player, along the line from the player to the meteor.
  const len = Math.hypot(mx, my);
  const [ux, uy] = [mx / len, my / len];
  const points = FLAME.map(([along, across]) => {
    const [px, py] = [mx + ux * along * flame - uy * across * r, my + uy * along * flame + ux * across * r];
    return `${round2(px)},${round2(py)}`;
  }).join(" ");
  return (
    <g className="meteormk" transform={`translate(${round2(x)} ${round2(y)})`} aria-label="Meteor marker">
      <title>Meteor marker</title>
      <polygon className="flame" points={points} />
      <circle cx={mx} cy={my} r={r} />
    </g>
  );
}
