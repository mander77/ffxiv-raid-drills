import { Fragment, type ReactNode, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useWindowKeydown } from "../../hooks/useWindowKeydown";
import { isPageKey } from "../../lib/dom";
import { kindInfo } from "../../lib/kinds";
import { answerStep, kindsOf, type Pattern, type StepStatus, soakedByOf, soakOf, statusAfter } from "../../lib/practice";
import { useRoleStore } from "../../stores/role";
import type { Drill, Point, StepResult } from "../../types";
import { LiveArena } from "../arena/LiveArena";
import { BarBox } from "../BarBox";
import { IconButton } from "../IconButton";
import { NextMechanicIcon, ResetIcon, WatchTabIcon } from "../icons";
import { LastAnswer } from "../LastAnswer";
import { MechanicIcon } from "../MechanicIcon";
import { PlayLayout } from "../PlayLayout";
import { PromptBar, type PromptTone } from "../PromptBar";
import { RuleBox } from "../RuleBox";
import { SetupText } from "../SetupText";
import { StepChips } from "../StepChips";
import { MechanicList } from "./MechanicList";

export interface DrillScreenProps {
  drill: Drill;
  pattern: Pattern;
  /** Names the try: the mechanic, its pattern, the role and the count of tries. A new one starts
      the screen fresh. */
  tryKey: string;
  /** The place of the mechanic in the list, and how many there are. */
  index: number;
  count: number;
  /** True when the mechanic has random parts, so New pattern gives a different one. */
  canChange: boolean;
  /** Called once when every step is answered, without Show me: true when every spot was correct. */
  onScore: (allCorrect: boolean) => void;
  onNextMechanic: () => void;
  /** Reset: the same pattern from its first step. */
  onReset: () => void;
  onNewPattern: () => void;
  /** Open this mechanic in the whole fight, on the Watch tab. */
  onWatch: () => void;
  /** Draw the mechanic again, so its weapons appear one at a time again. */
  onReplaySpawns: () => void;
  /** Open another mechanic, from the list of mechanics. */
  onPick: (drillId: string) => void;
}

/** One try at a mechanic: the answers so far, and Show me. */
interface TryState {
  /** The try this state belongs to (`DrillScreenProps.tryKey`). */
  tryKey: string;
  results: StepResult[];
  status: StepStatus;
  /** Show me is on: the correct spot for the step asked shows in blue. */
  shown: boolean;
  /** Show me was used, so this try does not count in your score: it was learning, not a test. */
  helped: boolean;
  /** After the try: the step you review with the step chips, or null for the result. */
  stepIndex: number | null;
}

/** One state of the prompt bar: the question, a step's result, the try's result, or a step under
    review. */
interface PromptState {
  /** Names the state: a new one draws new buttons and glows the bar again. */
  state: "ask" | "step" | "done" | "review";
  tone: PromptTone;
  /** The step count, while the question is open. */
  count?: string;
  text: ReactNode;
  actions: ReactNode;
}

/** A try with no answers yet. */
const freshTry = (tryKey: string): TryState => ({
  tryKey,
  results: [],
  status: "ask",
  shown: false,
  helped: false,
  stepIndex: null,
});

/** The screen of one Practice mechanic (a drill): click where you stand on the arena, one step at
    a time. It has the layout of Watch's player (PlayLayout). On a wide screen: on the left, the question with
    Show me (or why a spot was incorrect, or the result) over the mechanic, its steps, the last
    answer and, at the end, the rule; on the right, a bar over the list of mechanics, where you pick
    another mechanic. On a narrow screen, the same in one column: the left side over the arena, the
    right side under it, with the line sideways. */
export function DrillScreen({
  drill,
  pattern,
  tryKey,
  index,
  count,
  canChange,
  onScore,
  onNextMechanic,
  onReset,
  onNewPattern,
  onWatch,
  onReplaySpawns,
  onPick,
}: DrillScreenProps) {
  const { scene: sc, quarterTurns } = pattern;
  const role = useRoleStore((s) => s.role);
  // The state of a try is kept with the try it belongs to. A new try reads fresh state from its
  // first draw, so the screen never draws a new mechanic with the last one's answers. The screen
  // is not given a key for a new try, so the list of mechanics stays where it is, under your pointer.
  const [saved, setSaved] = useState(() => freshTry(tryKey));
  const { results, status, shown, helped, stepIndex } = saved.tryKey === tryKey ? saved : freshTry(tryKey);
  /** Changes this try's state; a change names only the fields it sets. */
  const update = (change: Partial<TryState>): void => setSaved({ tryKey, results, status, shown, helped, stepIndex, ...change });

  const n = results.length;
  const done = n >= sc.steps.length;
  const multi = sc.steps.length > 1;
  const last = n > 0 ? results[n - 1] : undefined;

  function handleArenaClick(p: Point): void {
    // After an incorrect spot the mechanic waits for Next step, so a click does not answer by accident.
    if (done || status === "incorrect") return;
    const r = answerStep(sc, quarterTurns, results, p);
    if (!r) return;
    const next = [...results, r];
    update({ results: next, status: statusAfter(sc, next), shown: false });
    if (next.length >= sc.steps.length && !helped) onScore(next.every((x) => x.correct));
  }
  function handleShowMe(): void {
    // Show me makes the try a helped one, and Hide does not undo that.
    update({ shown: !shown, helped: helped || !shown });
  }
  const nextStep = (): void => update({ status: "ask" });
  /** After the try, the step chips show a step: the arena and the prompt bar as they were then. */
  const goToStep = (step: number): void => update({ stepIndex: step });
  /** Try from here: answer the step on screen and the ones after it again. The answers before it
      stay. A part of a try does not count in your score, as with Show me. */
  function handleTryFromHere(): void {
    if (stepIndex === null) return;
    update({ results: results.slice(0, stepIndex), status: "ask", shown: false, helped: true, stepIndex: null });
  }

  // Enter: Next step after an answer, or Next mechanic at the end. Enter on a button is its click.
  // After the try, the arrows go to the step before or after; from the result, to the last or the first.
  useWindowKeydown((e) => {
    if (!isPageKey(e)) return;
    if (done && multi && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
      e.preventDefault();
      const back = e.key === "ArrowLeft";
      const end = sc.steps.length - 1;
      goToStep(stepIndex === null ? (back ? end : 0) : Math.max(0, Math.min(end, stepIndex + (back ? -1 : 1))));
      return;
    }
    if (e.key !== "Enter") return;
    if (done) {
      e.preventDefault();
      onNextMechanic();
    } else if (status !== "ask") {
      e.preventDefault();
      nextStep();
    }
  });

  const correct = results.filter((r) => r.correct).length;
  const allCorrect = correct === sc.steps.length;
  /** Reset: the same pattern from its first step. Always in the bar at the top of the left side. */
  const reset = (
    <IconButton label="Reset" variant="outline" onClick={onReset}>
      <ResetIcon aria-hidden="true" />
    </IconButton>
  );
  const nextMechanic = (
    <IconButton label="Next Mechanic" variant="default" onClick={onNextMechanic}>
      <NextMechanicIcon aria-hidden="true" />
    </IconButton>
  );
  /** After the try, the step the chips show (its place and your answer), or null for the result. */
  const reviewed = done && stepIndex !== null ? { stepIndex, r: results[stepIndex] } : null;
  /** What the prompt bar shows in each state: `state` names it, then its tone, text and buttons. */
  function promptState(): PromptState {
    if (reviewed)
      return {
        state: "review",
        tone: reviewed.r.correct ? "correct" : "incorrect",
        // Short, beside three buttons: the step's answer shows in full under the chips.
        text: (
          <p>
            <span className="block">
              Step {reviewed.stepIndex + 1}/{sc.steps.length}
            </span>{" "}
            <span className="font-semibold">{reviewed.r.correct ? "Correct" : "Not there"}</span>
          </p>
        ),
        actions: (
          <>
            <Button size="sm" variant="outline" onClick={handleTryFromHere}>
              Try From Here
            </Button>
            {nextMechanic}
            {reset}
          </>
        ),
      };
    if (done)
      return {
        state: "done",
        tone: allCorrect ? "correct" : "incorrect",
        text: (
          <p className="font-semibold">
            {allCorrect ? (multi ? "All steps correct" : "Correct") : multi ? `${correct} of ${sc.steps.length} correct` : "Not there"}
          </p>
        ),
        actions: (
          <>
            {nextMechanic}
            {reset}
          </>
        ),
      };
    if (status === "incorrect" && last)
      return {
        state: "step",
        tone: "incorrect",
        text: (
          <p>
            <span className="font-semibold">Not there.</span> {last.why ?? sc.steps[n - 1].answer[0]}
          </p>
        ),
        actions: (
          <>
            <Button size="sm" onClick={nextStep}>
              Next Step
            </Button>
            {reset}
          </>
        ),
      };
    // Show me: the correct spot for this step, and its answer in place of the question. Your next
    // click still answers.
    return {
      state: "ask",
      tone: "ask",
      count: `${n + 1}/${sc.steps.length}`,
      text: <p className="font-medium">{shown ? sc.steps[n].answer[0] : sc.steps[n].question}</p>,
      actions: (
        <>
          <Button size="sm" variant="outline" aria-pressed={shown} onClick={handleShowMe}>
            {shown ? "Hide" : "Show Me"}
          </Button>
          {reset}
        </>
      ),
    };
  }
  const prompt = promptState();
  // One prompt bar stays on screen through every state, so a screen reader reads each new text in
  // its live region. Only its buttons are drawn new when the state changes: the Reset you just
  // clicked is a new button then, and its tooltip does not stay open over the arena.
  const hud = (
    <div>
      {/* Below lg the mechanic's text comes after the arena and the list, so the name sits over the
          question and sticks with it. One line, cut short when long, so the arena never moves. On a
          wide screen the text is under the question already. */}
      <p className="truncate pb-1 font-display tracking-wide lg:hidden">{drill.title}</p>
      <PromptBar
        steady
        tone={prompt.tone}
        count={prompt.count}
        glowKey={prompt.state}
        actions={<Fragment key={prompt.state}>{prompt.actions}</Fragment>}
      >
        {prompt.text}
      </PromptBar>
    </div>
  );

  const panel = (
    <section aria-label="The mechanic" className="space-y-3">
      <div>
        <p className="text-sm text-muted-foreground">
          {drill.phase} · {drill.time}
        </p>
        <h2 className="font-display text-xl tracking-wide">{drill.title}</h2>
      </div>
      {/* What you do, with the icon the list of mechanics shows for it: one badge per kind it can be,
          for your job type. */}
      <div className="flex flex-wrap gap-1.5">
        {kindsOf(drill, role).map((kind) => (
          <Badge key={kind}>
            <MechanicIcon kind={kind} soak={soakOf(drill, role)} soakedBy={soakedByOf(drill, role)} />
            {kindInfo(kind, soakedByOf(drill, role)).name}
          </Badge>
        ))}
      </div>
      <SetupText lines={sc.setup} ordered={sc.ordered} />
      {/* During the try the chips only show how far you got; after it, they go to a step. */}
      {multi && (
        <StepChips count={sc.steps.length} results={results} stepIndex={stepIndex ?? undefined} onPick={done ? goToStep : undefined} />
      )}
      {/* Your answer goes under the chips: the last one, or the step the chips show. */}
      {reviewed ? (
        <LastAnswer correct={reviewed.r.correct} answer={sc.steps[reviewed.stepIndex].answer} why={reviewed.r.why} />
      ) : (
        last && <LastAnswer correct={last.correct} answer={sc.steps[n - 1].answer} why={last.why} />
      )}
      {/* The rule says why the spot is correct: at the end, and with Show me, which gives where. */}
      {(done || shown) && <RuleBox rule={sc.rule} />}
      {!done && sc.spawning?.play && (
        <Button variant="outline" onClick={onReplaySpawns}>
          Watch the Spawns Again
        </Button>
      )}
    </section>
  );
  /** The bar over the list of mechanics, in the look of the run's bar. */
  const bar = (
    <BarBox>
      <span className="flex-1 text-sm text-muted-foreground">
        Mechanic {index + 1} of {count}
      </span>
      {/* The buttons stay together, and go under the text when the bar has no room for them beside it. */}
      <div className="ml-auto flex gap-2">
        {/* The mechanic played correctly in the whole fight, one click from any try. */}
        <Button variant="outline" size="sm" onClick={onWatch}>
          <WatchTabIcon aria-hidden="true" />
          Watch in the Fight
        </Button>
        {/* A mechanic with nothing random would look the same again, so it gets no New pattern. */}
        {canChange && (
          <Button variant="outline" size="sm" onClick={onNewPattern}>
            New Pattern
          </Button>
        )}
      </div>
    </BarBox>
  );
  return (
    // The prompt bar sticks to the top of a narrow screen while you scroll down to the arena.
    <PlayLayout
      head={hud}
      stickyHead
      panel={panel}
      bar={bar}
      list={(place) => <MechanicList {...place} current={drill.id} onPick={onPick} />}
    >
      <LiveArena
        key={tryKey}
        scene={sc}
        quarterTurns={quarterTurns}
        // A step under review: the arena as it was when you answered it, and no clicks.
        results={reviewed ? results.slice(0, reviewed.stepIndex + 1) : results}
        showLast={status !== "ask" || done}
        hint={shown && status !== "incorrect"}
        onPointClick={reviewed ? undefined : handleArenaClick}
        className="block h-auto w-full"
      />
    </PlayLayout>
  );
}
