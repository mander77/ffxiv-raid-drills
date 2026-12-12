import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useFight } from "../../hooks/useFight";
import { useFightClock } from "../../hooks/useFightClock";
import { FightFrameContext } from "../../hooks/useFightFrame";
import { type Answered, activeSeg, answerFightStep, type FightState, segOpenToClick } from "../../lib/fight";
import { useProgressStore } from "../../stores/progress";
import type { Fight, Point, Role } from "../../types";
import { BarBox } from "../BarBox";
import { PlayLayout } from "../PlayLayout";
import { CastList } from "./CastList";
import { FightArena } from "./FightArena";
import { FightHud } from "./FightHud";
import { HitLabel } from "./HitLabel";
import { RunOverlay, type ShownResult } from "./RunOverlay";
import { RunProgress } from "./RunProgress";

export interface RunScreenProps {
  fight: Fight;
  you: Role;
  /** Stop at each new mechanic, so you can look first. */
  pauseAtMechanics?: boolean;
  /** Called once, when the fight ends. */
  onDone: (s: FightState) => void;
  /** Quit. */
  onQuit: (s: FightState) => void;
}

/** The run: the full fight on the fight clock, where you click your spot before each hit. The
    clock is useFightClock; this screen takes your clicks, scores them and draws the run. */
export function RunScreen({ fight, you: role, pauseAtMechanics = false, onDone, onQuit }: RunScreenProps) {
  // A result shows over the arena with the mechanic it came in, and goes when another starts.
  const [result, setResult] = useState<ShownResult | null>(null);
  const score = useProgressStore((s) => s.score);
  const fightId = useFight().id;
  const { clockRef, frames, view, hit, refresh, togglePause } = useFightClock({
    mode: "run",
    fight,
    pauseAtMechanics,
    onAnswer: showAnswer,
    onDone,
  });

  /** Show the result of an answer over the arena, and count a finished mechanic. */
  function showAnswer(a: Answered): void {
    const s = clockRef.current;
    const si = activeSeg(s.fight, s.time);
    setResult((was) => ({ n: (was?.n ?? 0) + 1, si, kind: a.kind }));
    if (a.scored) score({ fightId, role, id: a.scored.drill, correct: a.scored.allCorrect });
  }
  function handlePointClick(p: Point): void {
    const s = clockRef.current;
    const si = segOpenToClick(s);
    if (si < 0) return;
    const a = answerFightStep(s, si, p);
    if (a) showAnswer(a);
    refresh();
  }

  return (
    <FightFrameContext value={frames}>
      {/* The run asks with its prompt, which sticks below lg like a prompt bar. */}
      <PlayLayout
        head={<FightHud />}
        stickyHead
        bar={
          // The run's bar, in the place and the look of the player's play bar.
          <BarBox>
            <RunProgress />
            <Button variant="outline" size="sm" onClick={togglePause}>
              {view.waitingForGo ? "Go" : view.paused ? "Resume" : "Pause"}
            </Button>
            <Button variant="outline" size="sm" onClick={() => onQuit(clockRef.current)}>
              Quit
            </Button>
          </BarBox>
        }
        list={(place) => <CastList {...place} />}
      >
        <FightArena
          view={view}
          you={role}
          correctLabel
          pickSpot
          hit={hit}
          replay={0}
          onPointClick={handlePointClick}
          className="h-auto w-full"
        />
        {hit && hit.si === view.si && <HitLabel key={hit.n} hit={hit} />}
        <RunOverlay view={view} fight={fight} result={result} onPlay={togglePause} />
      </PlayLayout>
    </FightFrameContext>
  );
}
