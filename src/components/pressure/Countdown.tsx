import { useState } from "react";
import { useFightFrame } from "../../hooks/useFightFrame";
import { countdownOf } from "../../lib/fight";

/** The run: the 3-2-1 before each mechanic. It runs on the fight clock, so a pause stops it too. */
export function Countdown() {
  const [count, setCount] = useState<{ n: number; name: string } | null>(null);
  useFightFrame((s) => {
    const c = countdownOf(s);
    setCount((was) => (was?.n === c?.n && was?.name === c?.name ? was : c));
  });
  if (!count) return null;
  return (
    <div className="pointer-events-none absolute inset-0 grid place-content-center justify-items-center gap-2 bg-background/60 text-center">
      <b className="font-display text-8xl tabular-nums">{count.n}</b>
      <span className="text-xl font-semibold">{count.name}</span>
    </div>
  );
}
