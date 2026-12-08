import { type ReactNode, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { useFight } from "../../hooks/useFight";
import { useIsWide, WIDE_QUERY } from "../../hooks/useIsWide";
import { useWindowKeydown } from "../../hooks/useWindowKeydown";
import { isPageKey } from "../../lib/dom";
import { timerOf } from "../../lib/quickRound";
import { shuffle } from "../../lib/random";
import { timelineRowOf } from "../../lib/timelineCard";
import type { Option, QuizItem, SlotName } from "../../types";
import { ArenaFrame } from "../arena/ArenaFrame";
import { LearnPicture } from "../arena/LearnPicture";
import { PromptBar } from "../PromptBar";
import { RuleBox } from "../RuleBox";
import { StickyBar } from "../StickyBar";
import { AnswerButton } from "./AnswerButton";
import { TimelinePicture } from "./TimelinePicture";
import { TimerBar } from "./TimerBar";

/** An answer as shown: its text and correctness, and `k`, its place in the question's own list,
    which its preview on the picture follows. */
type ShownOption = Option & { k: number };

export interface QuestionCardProps {
  item: QuizItem;
  slot: SlotName;
  /** Pick an answer, then lock it in (Learn); on a card whose picture shows its answers, you see
      the pick there. Without it, one click answers, which also trains fast choices in the timed
      round. */
  previewAnswers?: boolean;
  /** What goes above the question: the phase, the time, the card count and the way around. */
  top?: ReactNode;
  /** Called once, when you lock in an answer. */
  onAnswer: (correct: boolean) => void;
  /** Called when you go on to the next card. */
  onNext: () => void;
  /** A timed card (the quick round on Challenge): the seconds to decide, after the time to read. */
  decideSecs?: number;
  /** Called once, when the time runs out before an answer. */
  onTimeout?: () => void;
  /** The card replaces one you went on from: the question takes the focus, which was on a
      button of the card before, so the keyboard and a screen reader carry on from the question. */
  focusQuestion?: boolean;
}

/** A multiple-choice card. A mechanic card has an arena picture, and its answers show on the
    picture before you lock one in. A timeline card has a picture of the fight timeline instead.
    Give it a `key` per card and slot, so each card starts fresh. */
export function QuestionCard({
  item,
  slot,
  previewAnswers = false,
  top,
  onAnswer,
  onNext,
  decideSecs,
  onTimeout,
  focusQuestion = false,
}: QuestionCardProps) {
  // TS note: a function passed to useState runs only on the first draw, so the answers are built
  // and shuffled once per card, not on every draw.
  const [q] = useState(() => item.build(slot));
  const [opts] = useState<ShownOption[]>(() => shuffle(q.options.map((o, k) => ({ ...o, k }))));
  const { pictures } = useFight();
  const [pick, setPick] = useState<number | null>(null);
  /** The answer picked to see on the picture, not locked in yet. */
  const [sel, setSel] = useState<number | null>(null);
  /** The answer you point at or move to with Tab. It shows on the picture while you do. */
  const [hover, setHover] = useState<number | null>(null);
  const question = useRef<HTMLHeadingElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const correct = useRef<HTMLButtonElement>(null);
  /** An incorrect pick's button, once you answered. */
  const picked = useRef<HTMLButtonElement>(null);
  const rule = useRef<HTMLDivElement>(null);
  /** A timed card: its timer, made once, and whether the time ran out (you froze). */
  const [timer] = useState(() => (decideSecs ? timerOf([q.prompt, ...q.options.map((o) => o.t)], decideSecs) : null));
  const [slow, setSlow] = useState(false);

  const answered = pick !== null || slow;
  const fig = pictures[item.id]?.(slot);
  /** You pick, then lock in. */
  const picks = previewAnswers;
  /** The pick shows on the picture. */
  const previews = picks && Boolean(fig?.options);
  const row = fig ? null : timelineRowOf(item);
  const correctName = q.options.find((o) => o.correct)?.t ?? "";
  const shown = hover ?? sel;
  const preview = !answered && shown !== null ? fig?.options?.[opts[shown].k] : undefined;

  function lockIn(i: number): void {
    if (answered) return;
    setPick(i);
    onAnswer(opts[i].correct === true);
  }
  function handleTimeout(): void {
    if (answered) return;
    setSlow(true);
    onTimeout?.();
  }
  function handleOptionClick(i: number): void {
    if (picks) setSel(i);
    else lockIn(i);
  }

  // A new card: the question takes the focus from the button that went on, which is gone.
  useEffect(() => {
    if (focusQuestion) question.current?.focus({ preventScroll: true });
  }, [focusQuestion]);

  // After the answer, Next takes the focus, so Enter goes on, and what changed scrolls into view.
  // On a wide screen the rule sits under the prompt bar, always in view, and the answers scroll in
  // their own column, so the correct answer, with its explanation, scrolls into view there. Then
  // an incorrect pick does: it stays in view with its tag, and the correct answer shows as much as
  // still fits. On a narrow screen the rule sits over the answers, under the sticky bar: it
  // scrolls into view.
  useEffect(() => {
    if (!answered) return;
    next.current?.focus({ preventScroll: true });
    if (window.matchMedia(WIDE_QUERY).matches) {
      correct.current?.scrollIntoView({ block: "nearest" });
      picked.current?.scrollIntoView({ block: "nearest" });
    } else rule.current?.scrollIntoView({ block: "nearest" });
  }, [answered]);

  // The keyboard: a number key picks an answer (or answers, without Lock In), and Enter locks in
  // the picked one or goes on to the next card. A number key works on an answer button too; Enter
  // on a button is that button's own click. Keys in a dialog or a menu stay theirs.
  useWindowKeydown((e) => {
    if (!isPageKey(e, { buttons: true })) return;
    if (!answered && /^[1-9]$/.test(e.key)) {
      const i = Number(e.key) - 1;
      if (i >= opts.length) return;
      e.preventDefault();
      if (picks) setSel(i);
      else lockIn(i);
    } else if (!answered && picks && e.key === "Enter" && sel !== null) {
      e.preventDefault();
      lockIn(sel);
    } else if (answered && e.key === "Enter") {
      e.preventDefault();
      onNext();
    }
  });

  /** A wide screen (lg, 1024 px and up): a card with an arena picture has the layout of Practice. */
  const wide = useIsWide();
  const pictureLabel = answered
    ? "Arena picture. The green area shows the answer."
    : preview && shown !== null
      ? `Arena picture of answer ${shown + 1}.`
      : "Arena picture of the setup.";
  const arena = fig && (
    <LearnPicture fig={fig} answered={answered} preview={preview} you={slot} label={pictureLabel} className="h-auto w-full" />
  );
  const note = answered && fig?.note;

  const pickedCorrect = pick !== null && opts[pick].correct === true;
  /** The prompt bar: the question with Lock in, then how the answer went with Next. */
  const bar = (
    <PromptBar
      tone={!answered ? "ask" : pickedCorrect ? "correct" : "incorrect"}
      actions={
        answered ? (
          <Button ref={next} size="sm" onClick={onNext}>
            Next
          </Button>
        ) : (
          picks && (
            <Button size="sm" disabled={sel === null} onClick={() => sel !== null && lockIn(sel)}>
              Lock In
            </Button>
          )
        )
      }
    >
      {answered && <p className="font-semibold">{slow ? "Froze: the time ran out." : pickedCorrect ? "Correct." : "Not this one."}</p>}
      {/* tabIndex -1: the code can focus the question, but Tab passes it by. */}
      <h2
        ref={question}
        tabIndex={-1}
        className={cn("text-balance outline-none", answered ? "text-muted-foreground" : "text-base font-semibold")}
      >
        {q.prompt}
      </h2>
    </PromptBar>
  );
  const choices = (
    <fieldset className="space-y-2">
      <legend className="sr-only">Answers</legend>
      {opts.map((o, i) => (
        <AnswerButton
          key={o.t}
          ref={o.correct ? correct : i === pick ? picked : undefined}
          n={i + 1}
          text={o.t}
          state={!answered ? (picks && sel === i ? "picked" : "open") : o.correct ? "correct" : i === pick ? "incorrect" : "other"}
          why={answered && o.correct ? q.why : undefined}
          pressed={picks && !answered ? sel === i : undefined}
          onClick={() => handleOptionClick(i)}
          onPoint={(on) => previews && !answered && setHover(on ? i : null)}
        />
      ))}
    </fieldset>
  );
  /** After the answer: the rule and the source. */
  const feedback = answered && (
    <>
      <RuleBox ref={rule} rule={q.rule} />
      {q.src && <p className="text-xs text-muted-foreground">Source: {q.src}</p>}
    </>
  );
  /** The keys, under the answers. They hide on a touch screen. */
  const keys = answered ? (
    <KeyHint>
      <Kbd>Enter</Kbd> next
    </KeyHint>
  ) : picks ? (
    <p className="text-sm text-muted-foreground">
      {previews ? "Pick an answer to see it on the picture, then Lock In." : "Pick an answer, then Lock In."}
      <KeyHint>
        {" "}
        <Kbd>1</Kbd> to <Kbd>{opts.length}</Kbd> pick, <Kbd>Enter</Kbd> lock in.
      </KeyHint>
    </p>
  ) : (
    <KeyHint>
      Press <Kbd>1</Kbd> to <Kbd>{opts.length}</Kbd> or click an answer.
    </KeyHint>
  );
  // After the answer the rule comes first, over the answers, so it is the first thing you see.
  const answers = (
    <div className="space-y-4">
      {feedback}
      {choices}
      {keys}
    </div>
  );

  // A wide screen, with an arena picture: a column against the arena's floor, lined up with its
  // top, as on Practice, running on to the bottom of a tall screen. The prompt bar sits at its
  // top, where Practice has its bar, and after the answer the rule sits under it, so both are
  // always in view; the answers scroll under them. The arena gets the height the question took
  // above it.
  if (wide && arena) {
    return (
      <div className="space-y-4">
        {top}
        {timer && <TimerBar timer={timer} stopped={answered} onTimeout={handleTimeout} />}
        <div className="flex justify-center">
          <ArenaFrame
            before={
              <div className="flex w-80 flex-col gap-4">
                {bar}
                {feedback}
                <ScrollArea className="min-h-0 flex-1">
                  <div className="space-y-4">
                    {choices}
                    {keys}
                    {note && <p className="text-sm text-muted-foreground">{note}</p>}
                  </div>
                </ScrollArea>
              </div>
            }
            tallSides
            className="mx-0 ml-80 min-w-0 flex-1"
          >
            <figure>{arena}</figure>
          </ArenaFrame>
        </div>
      </div>
    );
  }

  const picture = arena ? (
    <figure>
      <ArenaFrame>{arena}</ArenaFrame>
      {note && <figcaption className="mt-2 text-sm text-muted-foreground">{note}</figcaption>}
    </figure>
  ) : row !== null ? (
    <TimelinePicture row={row} time={item.time} answered={answered} correctName={correctName} />
  ) : null;

  // The card's box holds the whole card, so the prompt bar sticks to the top of the screen until
  // you have scrolled past all of it.
  return (
    <div className="space-y-4">
      {top}
      {timer && <TimerBar timer={timer} stopped={answered} onTimeout={handleTimeout} />}
      <StickyBar>{bar}</StickyBar>
      {/* A mechanic card's arena picture gets the wide column; a timeline card's picture the narrow one. */}
      <div
        className={cn(
          "grid gap-6",
          fig ? "md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]" : row !== null && "md:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]",
        )}
      >
        {/* The picture sits beside the answers, on the right. On a phone it goes above them. */}
        {picture && <div className="md:order-last">{picture}</div>}
        {answers}
      </div>
    </div>
  );
}

interface KeyHintProps {
  children: ReactNode;
}

/** A hint about keyboard keys. It hides on a touch screen, where there is no keyboard. */
function KeyHint({ children }: KeyHintProps) {
  return <span className="text-sm text-muted-foreground pointer-coarse:hidden">{children}</span>;
}
