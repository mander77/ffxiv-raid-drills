import { useEffect, useState } from "react";
import type { Boss } from "../../types";
import { BossMark } from "./BossMark";

/** Where a boss with no facing turns from when he first turns to a target: north, where his tank
    holds him before the cast. */
const TURN_FROM = 0;

/** The short way round from one facing to another, in degrees: -180 to 180. */
const shortTurn = (from: number, to: number): number => ((((to - from) % 360) + 540) % 360) - 180;

export interface TurningBossProps {
  boss: Boss;
}

/** The boss on a live arena. When he only turns (the same spot, a new facing), his ring turns from
    the old facing to the new one, the short way round, as he does in the game. His first turn on a
    spot, from no facing to a target, starts from north. A jump draws him at once: each spot gets a
    new ring (the key), so the ring's CSS transition has no old angle to turn from. */
export function TurningBoss({ boss }: TurningBossProps) {
  return <BossOnSpot key={`${boss.x} ${boss.y}`} boss={boss} />;
}

/** The boss on one spot. A change to no facing draws him at once. The angle is kept unwrapped (it
    can pass 360), so the next turn starts from where the ring is. */
function BossOnSpot({ boss }: TurningBossProps) {
  const { f } = boss;
  const [angle, setAngle] = useState<number | null>(f);
  /** His facing at the last draw, to tell a change of facing, and his first turn from the others. */
  const [last, setLast] = useState(f);
  /** His first turn's angle, set once the browser has painted him facing north. */
  const [firstTurn, setFirstTurn] = useState<number | null>(null);

  // A new facing: work out the ring's angle now, while drawing, as React's docs advise for state
  // that follows a prop ("Adjusting some state when a prop changes").
  if (f !== last) {
    setLast(f);
    setFirstTurn(null);
    if (f == null) setAngle(null);
    else if (last == null) {
      // His first turn: show him facing north first, then turn him (the effect below).
      setAngle(TURN_FROM);
      setFirstTurn(TURN_FROM + shortTurn(TURN_FROM, f));
    } else setAngle(angle == null ? f : angle + shortTurn(angle, f));
  }

  // The first turn waits until the browser has painted him facing north, so the ring's CSS
  // transition has an angle to turn from. The browser's paint is outside React: an effect.
  useEffect(() => {
    let inner = 0;
    const outer =
      firstTurn == null
        ? 0
        : requestAnimationFrame(() => {
            inner = requestAnimationFrame(() => setAngle(firstTurn));
          });
    return () => {
      cancelAnimationFrame(outer);
      cancelAnimationFrame(inner);
    };
  }, [firstTurn]);

  return <BossMark boss={{ ...boss, f: angle }} />;
}
