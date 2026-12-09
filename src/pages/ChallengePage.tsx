// The Challenge page (/challenge): the same questions, fast. A quick round of timed questions
// (/challenge/quick), or the run: the full fight on the clock, where you click your spots
// (/challenge/run). Each has its own address, so Back goes to the start and a reload starts a new
// one. Watch the Correct Moves, the player, is the Watch tab (WatchPage).
import { lazy, type ReactNode, useMemo, useState } from "react";
import { Navigate, useLocation, useNavigate, useParams } from "react-router";
import { ChallengeStart } from "../components/fight/ChallengeStart";
import { QuickRound } from "../components/fight/QuickRound";
import { RunScore } from "../components/fight/RunScore";
import { PageContainer } from "../components/PageContainer";
import { PageTitle } from "../components/PageTitle";
import { useFight } from "../hooks/useFight";
import { useFightLink } from "../hooks/useFightLink";
import { newCode } from "../lib/random";
import { tabOf } from "../lib/tabs";
import { playerLink } from "../lib/watch";
import { useRoleStore } from "../stores/role";
import { choicesOf, useSettingsStore } from "../stores/settings";
import type { Choices, Fight, RunRequest, StepResult } from "../types";

/** The fight on the clock loads only when a run starts, so the start screen and the quick round
    do not wait for it. App's Suspense shows an empty page meanwhile. */
const FightScreen = lazy(() => import("../components/fight/FightScreen").then((m) => ({ default: m.FightScreen })));

/** The run at /challenge/run: the fight on the clock, then its score.
    TS note: a union of object types with a `kind` field is a discriminated union. After a check
    such as `run.kind === "score"`, TypeScript knows that `run.results` exists. */
type RunScreen =
  | { kind: "run"; code: string; choices: Choices }
  | { kind: "score"; fight: Fight; results: StepResult[][]; stopped: boolean };

/** What the router's state may hold at /challenge/quick and /challenge/run. */
interface ChallengeState {
  /** Opened from Challenge's start, so Quit goes back to that page in the history. */
  fromStart?: boolean;
  /** The fight Watch's "Run This Fight" asks for. */
  run?: RunRequest;
}

/** The run that Watch's "Run This Fight" asks for, in the router's state, if any. */
function runRequestOf(state: unknown): RunRequest | undefined {
  const run = (state as ChallengeState | null)?.run;
  return run && typeof run.code === "string" && typeof run.choices === "object" ? run : undefined;
}

export function ChallengePage() {
  const { mode } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const role = useRoleStore((s) => s.role);
  const fight = useFight();
  const link = useFightLink();
  const saved = useSettingsStore((s) => s.choices[fight.id]);
  const choices = useMemo(() => choicesOf(saved, fight), [saved, fight]);
  const pauseAtMechanics = useSettingsStore((s) => s.pauseAtMechanics);
  // The run Watch sent, or a new one: a reload of /challenge/run starts a new fight.
  const [run, setRun] = useState<RunScreen>(() => {
    const asked = runRequestOf(location.state);
    return { kind: "run", code: asked?.code ?? newCode(), choices: asked?.choices ?? choices };
  });
  const fromStart = (location.state as ChallengeState | null)?.fromStart === true;

  /** Opens the quick round or a new run from the start, as a new page in the history. */
  function open(next: "quick" | "run"): void {
    if (next === "run") setRun({ kind: "run", code: newCode(), choices });
    navigate(link(`/challenge/${next}`), { state: { fromStart: true } satisfies ChallengeState });
  }
  /** A new run after the score, on the same page in the history. The address keeps no run of
      Watch's, so a reload starts a new fight. */
  function runAgain(): void {
    setRun({ kind: "run", code: newCode(), choices });
    navigate(link("/challenge/run"), { replace: true, state: { fromStart } satisfies ChallengeState });
  }
  /** Back to Challenge's start: the page before, when you came from it; else in its place. */
  function leave(): void {
    if (fromStart) navigate(-1);
    else navigate(link("/challenge"), { replace: true });
  }

  let body: ReactNode;
  let title: string | undefined;
  if (mode === "quick") {
    title = "Quick Round";
    body = <QuickRound onBack={leave} />;
  } else if (run.kind === "score" && mode === "run") {
    title = "Run Score";
    body = (
      <RunScore
        fight={run.fight}
        results={run.results}
        stopped={run.stopped}
        onAgain={runAgain}
        // The same fight on Watch, so you see the correct moves for the patterns you just had. It
        // takes the score's place in the history: Back from Watch goes to Challenge's start.
        onWatch={() => navigate(link(playerLink(fight, run.fight.code, run.fight.choices)), { replace: true })}
      />
    );
  } else if (run.kind === "run" && mode === "run") {
    title = "The Run";
    body = (
      <Run
        key={`${run.code}-${role}`}
        code={run.code}
        choices={run.choices}
        pauseAtMechanics={pauseAtMechanics}
        onEnd={setRun}
        onLeave={leave}
      />
    );
  } else if (mode === undefined) body = <ChallengeStart onQuick={() => open("quick")} onRun={() => open("run")} />;
  else return <Navigate to={link("/challenge")} replace />;

  return (
    <main>
      <PageTitle detail={title} />
      <PageContainer className="space-y-6 py-6">
        <p className="text-muted-foreground">{tabOf("/challenge")?.lede}</p>
        {body}
      </PageContainer>
    </main>
  );
}

interface RunProps {
  code: string;
  choices: Choices;
  pauseAtMechanics: boolean;
  /** The run is over: its score. */
  onEnd: (score: RunScreen) => void;
  /** Quit before any answer: back to the start. */
  onLeave: () => void;
}

/** The run: every mechanic in fight order at real speed. Click your spot before each hit lands. */
function Run({ code, choices, pauseAtMechanics, onEnd, onLeave }: RunProps) {
  const role = useRoleStore((s) => s.role);
  const { build } = useFight().fullFight;
  const fight = useMemo(() => build(role, code, choices), [build, role, code, choices]);
  return (
    <FightScreen
      mode="run"
      fight={fight}
      you={role}
      pauseAtMechanics={pauseAtMechanics}
      onDone={(s) => onEnd({ kind: "score", fight, results: s.results.map((r) => [...r]), stopped: false })}
      // Quit: your score so far, or the start screen when you answered nothing.
      onQuit={(s) =>
        s.results.some((r) => r.length) ? onEnd({ kind: "score", fight, results: s.results.map((r) => [...r]), stopped: true }) : onLeave()
      }
    />
  );
}
