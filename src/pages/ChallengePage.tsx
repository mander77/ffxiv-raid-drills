// The Challenge page (/challenge): the same questions, fast. A quick round of timed questions, or
// the run: the full fight on the clock, where you click your spots. Watch the Correct Moves, the
// player, is the Watch tab (WatchPage).
import { type ReactNode, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { PageContainer } from "../components/PageContainer";
import { PageTitle } from "../components/PageTitle";
import { FightScreen } from "../components/pressure/FightScreen";
import { PressureStart } from "../components/pressure/PressureStart";
import { QuickRound } from "../components/pressure/QuickRound";
import { RunScore } from "../components/pressure/RunScore";
import { useFight } from "../hooks/useFight";
import { useFightLink } from "../hooks/useFightLink";
import { newCode } from "../lib/random";
import { tabOf } from "../lib/tabs";
import { playerLink } from "../lib/watch";
import { choicesOf, usePressureStore } from "../stores/pressure";
import { useSlotStore } from "../stores/slot";
import type { Choices, Fight, RunRequest, StepResult } from "../types";

/** What the page shows at /challenge. */
// TS note: a union of object types with a `kind` field is a discriminated union. After a check
// such as `screen.kind === "run"`, TypeScript knows that `screen.code` exists.
type Screen =
  | { kind: "start" }
  | { kind: "quick" }
  | { kind: "run"; code: string; choices: Choices; n: number }
  | { kind: "score"; fight: Fight; results: StepResult[][]; stopped: boolean };

/** What each screen adds to the page's title. The start screen is the tab itself. */
const SCREEN_TITLE: Record<Screen["kind"], string | undefined> = {
  start: undefined,
  quick: "Quick Round",
  run: "The Run",
  score: "Run Score",
};

/** The run that Watch's "Run This Fight" asks for, in the router's state, if any. */
function runRequestOf(state: unknown): RunRequest | undefined {
  const run = (state as { run?: RunRequest } | null)?.run;
  return run && typeof run.code === "string" && typeof run.choices === "object" ? run : undefined;
}

export function ChallengePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const slot = useSlotStore((s) => s.slot);
  const fight = useFight();
  const link = useFightLink();
  const saved = usePressureStore((s) => s.choices[fight.id]);
  const choices = useMemo(() => choicesOf(saved, fight), [saved, fight]);
  const pauseAtMechanics = usePressureStore((s) => s.pauseAtMechanics);
  // Challenge opens on its start, or on the run Watch sent.
  const [screen, setScreen] = useState<Screen>(() => {
    const run = runRequestOf(location.state);
    return run ? { kind: "run", code: run.code, choices: run.choices, n: 0 } : { kind: "start" };
  });

  function startRun(c: string, ch: Choices): void {
    setScreen((was) => ({ kind: "run", code: c, choices: ch, n: was.kind === "run" ? was.n + 1 : 0 }));
    // The address carries no run, so a reload does not start Watch's run again.
    navigate(link("/challenge"), { replace: true });
  }

  let body: ReactNode;
  if (screen.kind === "quick") body = <QuickRound onBack={() => setScreen({ kind: "start" })} />;
  else if (screen.kind === "run")
    body = <Run key={`${screen.n}-${slot}`} screen={screen} pauseAtMechanics={pauseAtMechanics} onEnd={setScreen} />;
  else if (screen.kind === "score")
    body = (
      <RunScore
        fight={screen.fight}
        results={screen.results}
        stopped={screen.stopped}
        onAgain={() => startRun(newCode(), choices)}
        // The same fight on Watch, so you see the correct moves for the patterns you just had.
        onWatch={() => navigate(link(playerLink(fight, screen.fight.code, screen.fight.choices)))}
      />
    );
  else body = <PressureStart onQuick={() => setScreen({ kind: "quick" })} onRun={() => startRun(newCode(), choices)} />;

  return (
    <main>
      <PageTitle detail={SCREEN_TITLE[screen.kind]} />
      <PageContainer className="space-y-6 py-6">
        <p className="text-muted-foreground">{tabOf("/challenge")?.lede}</p>
        {body}
      </PageContainer>
    </main>
  );
}

interface RunProps {
  screen: Extract<Screen, { kind: "run" }>;
  pauseAtMechanics: boolean;
  onEnd: (next: Screen) => void;
}

/** The run: every mechanic in fight order at real speed. Click your spot before each hit lands. */
function Run({ screen, pauseAtMechanics, onEnd }: RunProps) {
  const slot = useSlotStore((s) => s.slot);
  const { build } = useFight().fullFight;
  const fight = useMemo(() => build(slot, screen.code, screen.choices), [build, slot, screen.code, screen.choices]);
  return (
    <FightScreen
      mode="run"
      fight={fight}
      slot={slot}
      pauseAtMechanics={pauseAtMechanics}
      onDone={(s) => onEnd({ kind: "score", fight, results: s.results.map((r) => [...r]), stopped: false })}
      // Quit: your score so far, or the start screen when you answered nothing.
      onQuit={(s) =>
        onEnd(
          s.results.some((r) => r.length)
            ? { kind: "score", fight, results: s.results.map((r) => [...r]), stopped: true }
            : { kind: "start" },
        )
      }
    />
  );
}
