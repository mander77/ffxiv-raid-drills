import { Button } from "@/components/ui/button";
import type { Answered, FightView } from "../../lib/fight";
import type { Fight } from "../../types";
import { Countdown } from "./Countdown";
import { RunResult } from "./RunResult";

/** A result of the run, with the mechanic it came in (`si`), so it goes when another starts. */
export interface ShownResult {
  /** Counts the results, so each one plays its fade anew. */
  n: number;
  si: number;
  kind: Answered["kind"];
}

export interface RunOverlayProps {
  view: FightView;
  fight: Fight;
  /** The last result, if any. */
  result: ShownResult | null;
  /** Resume, or Go after a stop at a new mechanic. */
  onPlay: () => void;
}

/** The run, over the arena: your last result, the 3-2-1, and while paused, Resume, or at a stop at
    a new mechanic, its name and Go. */
export function RunOverlay({ view, fight, result, onPlay }: RunOverlayProps) {
  return (
    <>
      {result && result.si === view.si && <RunResult key={result.n} kind={result.kind} />}
      <Countdown />
      {view.paused && !view.waitingForGo && (
        <div className="absolute inset-0 grid place-items-center bg-background/75">
          <Button onClick={onPlay}>Resume</Button>
        </div>
      )}
      {view.waitingForGo && view.si >= 0 && (
        // A stop at a new mechanic: a bar at the bottom of the arena, which leaves the floor in view.
        <div className="absolute inset-x-2 bottom-2 flex items-center gap-3 rounded-lg border bg-card p-3 text-sm shadow-md">
          <span className="flex-1">
            New mechanic: <b>{fight.segs[view.si].title}</b>. Look at the floor, then press Go.
          </span>
          <Button onClick={onPlay}>Go</Button>
        </div>
      )}
    </>
  );
}
