// The Pressure page (/pressure): the same questions, fast. A quick round of timed questions, or
// the full fight on the clock: the run, where you click your spots, and Watch the correct moves,
// the player. A link to the player holds its fight: /pressure/<code>[/<picks>][?t=<seconds>],
// after the fight's id when the address has one.
import { type ReactNode, useMemo, useState } from "react";
import { Navigate, useNavigate, useParams, useSearchParams } from "react-router";
import { PageContainer } from "../components/PageContainer";
import { PageTitle } from "../components/PageTitle";
import { FightScreen } from "../components/pressure/FightScreen";
import { FightSettings } from "../components/pressure/FightSettings";
import { PressureStart } from "../components/pressure/PressureStart";
import { QuickRound } from "../components/pressure/QuickRound";
import { RunScore } from "../components/pressure/RunScore";
import { WatchDone } from "../components/pressure/WatchDone";
import { useFight } from "../hooks/useFight";
import { useFightLink } from "../hooks/useFightLink";
import { parseChoices, playerLink } from "../lib/pressure";
import { isCode, newCode } from "../lib/random";
import { tabOf } from "../lib/tabs";
import { choicesOf, usePressureStore } from "../stores/pressure";
import { useSlotStore } from "../stores/slot";
import type { Choices, Fight, StepResult } from "../types";

/** What the page shows at /pressure. The player has its own address, so it is not one of these. */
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

export function PressurePage() {
  const { code, picks } = useParams();
  const navigate = useNavigate();
  const slot = useSlotStore((s) => s.slot);
  const fight = useFight();
  const link = useFightLink();
  const saved = usePressureStore((s) => s.choices[fight.id]);
  const choices = useMemo(() => choicesOf(saved, fight), [saved, fight]);
  const pauseAtMechanics = usePressureStore((s) => s.pauseAtMechanics);
  const [screen, setScreen] = useState<Screen>({ kind: "start" });

  function startRun(c: string, ch: Choices): void {
    setScreen((was) => ({ kind: "run", code: c, choices: ch, n: was.kind === "run" ? was.n + 1 : 0 }));
    navigate(link("/pressure"));
  }
  function watch(c: string, ch: Choices): void {
    navigate(link(playerLink(fight, c, ch)));
  }

  let body: ReactNode;
  if (code !== undefined) {
    // A link to a fight that is not a code opens the start screen.
    if (!isCode(code)) return <Navigate to={link("/pressure")} replace />;
    body = <Player key={code.toUpperCase()} code={code.toUpperCase()} picks={picks} onRun={startRun} />;
  } else if (screen.kind === "quick") body = <QuickRound onBack={() => setScreen({ kind: "start" })} />;
  else if (screen.kind === "run")
    body = <Run key={`${screen.n}-${slot}`} screen={screen} pauseAtMechanics={pauseAtMechanics} onEnd={setScreen} />;
  else if (screen.kind === "score")
    body = (
      <RunScore
        fight={screen.fight}
        results={screen.results}
        stopped={screen.stopped}
        onAgain={() => startRun(newCode(), choices)}
        // The same fight, so you see the correct moves for the patterns you just had.
        onWatch={() => watch(screen.fight.code, screen.fight.choices)}
      />
    );
  else
    body = (
      <PressureStart
        onQuick={() => setScreen({ kind: "quick" })}
        onRun={() => startRun(newCode(), choices)}
        // A new fight with your saved picks.
        onWatch={() => watch(newCode(), choices)}
      />
    );

  return (
    <main>
      <PageTitle detail={code !== undefined ? "Watch the Correct Moves" : SCREEN_TITLE[screen.kind]} />
      <PageContainer className="space-y-6 py-6">
        <p className="text-muted-foreground">{tabOf("/pressure")?.lede}</p>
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

interface PlayerProps {
  code: string;
  /** The picks part of the address, such as "raw=axe,ult=cw". */
  picks: string | undefined;
  /** Run this fight. */
  onRun: (code: string, choices: Choices) => void;
}

/** Watch the correct moves: the player for the fight in the address. New picks or another slot (H1
    or H2) build the same fight again, with its own spots, at the same moment. The address follows
    the player: paused, it holds the moment, so a copied link opens the same place. */
function Player({ code, picks, onRun }: PlayerProps) {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const slot = useSlotStore((s) => s.slot);
  const data = useFight();
  const link = useFightLink();
  /** The player's address for a fight code and picks, and the moment. */
  const player = (c: string, ch: Choices, at?: number): string => link(playerLink(data, c, ch, at));
  const speed = usePressureStore((s) => s.speed);
  const setSpeed = usePressureStore((s) => s.setSpeed);
  const setChoices = usePressureStore((s) => s.setChoices);
  const [done, setDone] = useState(false);
  const linkChoices = useMemo(() => (picks ? parseChoices(data, picks) : data.fullFight.random), [data, picks]);
  const fight = useMemo(() => data.fullFight.build(slot, code, linkChoices), [data, slot, code, linkChoices]);
  const t = Number(params.get("t"));
  const startTime = Number.isFinite(t) && t > 0 ? Math.min(t, fight.end) : undefined;

  /** The same fight with new picks: the player builds it again at the same moment. They become
      your saved picks too. */
  function changePicks(next: Choices): void {
    setChoices(data.id, next);
    navigate({ pathname: player(code, next), search: params.toString() }, { replace: true });
  }

  if (done)
    return (
      <WatchDone
        summary={fight.summary}
        onRun={() => onRun(code, linkChoices)}
        onWatch={() => {
          setDone(false);
          navigate(player(code, linkChoices), { replace: true });
        }}
      />
    );
  return (
    <FightScreen
      mode="watch"
      fight={fight}
      slot={slot}
      startTime={startTime}
      speed={speed}
      onSpeed={setSpeed}
      settings={<FightSettings code={code} choices={linkChoices} onChange={changePicks} />}
      onDone={() => setDone(true)}
      onPause={(at) => setParams(at === null ? {} : { t: String(Math.round(at * 10) / 10) }, { replace: true })}
      onNewFight={(at) => navigate(player(newCode(), linkChoices, at))}
    />
  );
}
