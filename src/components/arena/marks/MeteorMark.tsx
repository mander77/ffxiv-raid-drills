import { round2 } from "../../../lib/geometry";

/** A meteor marker's meteor: its middle, up and to the right of the player, its size and the
    length of its flame. The app's choice: it sits over the player's mark (4.8 units across),
    between a stack marker's arrows. */
const METEOR = { x: 3.4, y: -5.6, r: 1.8, flame: 5 };
/** The flame behind the meteor, as [along, across] pairs: `along` in flame lengths out behind
    the meteor's middle, `across` in meteor radii. Three tongues, the middle one longest. */
const FLAME = [
  [0, 1],
  [0.75, 1.25],
  [0.5, 0.4],
  [1, 0],
  [0.5, -0.4],
  [0.75, -1.25],
  [0, -1],
] as const;

interface MeteorMarkProps {
  x: number;
  y: number;
}

/** A meteor marker: a meteor over the player's head with its flame behind it, falling at them.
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
