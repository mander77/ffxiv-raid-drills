import { useEffect, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router";
import { Button } from "@/components/ui/button";
import { useFight } from "../../hooks/useFight";
import { useFightLink } from "../../hooks/useFightLink";
import type { ChipGroup } from "../../lib/learnDeck";
import { type RoundTab, roundOf, useProgressStore } from "../../stores/progress";
import { useRoleStore } from "../../stores/role";
import type { QuizItem } from "../../types";
import { ChipRow } from "../ChipRow";
import { NextCardIcon, PreviousCardIcon } from "../icons";
import { PageTitle } from "../PageTitle";
import { RoundDone } from "../RoundDone";
import { QuestionCard } from "./QuestionCard";

export interface QuizDeckProps {
  /** The tab, which is also the start of its address: /learn. */
  tab: RoundTab;
  /** The cards, in deck order. */
  items: readonly QuizItem[];
  /** The chips: the mechanics on Learn. */
  chips: readonly ChipGroup[];
  /** What the chip row is for, for screen readers. */
  chipLabel: string;
  /** Pick an answer, and see it on a card's picture, before you lock it in (Learn). */
  previewAnswers?: boolean;
}

/** A tab of question cards: one card at a time, in fight order, with Back, Next and the chips.
    The card is in the address (/learn/k-sword), so a link opens it. After the last card, the
    round ends with your score. */
export function QuizDeck({ tab, items, chips, chipLabel, previewAnswers = false }: QuizDeckProps) {
  const { card } = useParams();
  const navigate = useNavigate();
  const role = useRoleStore((s) => s.role);
  const fightId = useFight().id;
  const inFight = useFightLink();
  const round = useProgressStore((s) => roundOf(s, fightId, tab));
  const record = useProgressStore((s) => s.record);
  const visit = useProgressStore((s) => s.visit);
  const newRound = useProgressStore((s) => s.newRound);
  const finish = useProgressStore((s) => s.finish);
  /** You went from card to card here: each new card puts the focus on its question, as the button
      you used goes with the old card. Not on the first card the page opens on. */
  const [moved, setMoved] = useState(false);

  const i = items.findIndex((it) => it.id === card);
  const item = i >= 0 ? items[i] : undefined;

  // Remember the card, so the tab opens on it again.
  useEffect(() => {
    if (item) visit(fightId, tab, item.id);
  }, [item, fightId, tab, visit]);

  const link = (id: string): string => inFight(`/${tab}/${id}`);
  function goTo(id: string): void {
    setMoved(true);
    navigate(link(id));
  }

  // A fight with no cards on this tab yet: say so, as there is no first card to open.
  if (items.length === 0) {
    return (
      <>
        <PageTitle />
        <p>Not yet available for this fight.</p>
      </>
    );
  }

  // /learn with no card: the round is done, or it opens on the card you were on, or the first one.
  if (card === undefined) {
    if (round.finished) {
      const mine = round.role === role;
      return (
        <>
          <PageTitle detail="Round Done" />
          <RoundDone
            correct={mine ? round.correct : 0}
            done={mine ? round.done : 0}
            onAgain={() => {
              newRound(fightId, tab);
              navigate(link(items[0].id));
            }}
          />
        </>
      );
    }
    return <Navigate to={link(round.current ?? items[0].id)} replace />;
  }
  // A card that does not exist: start from the first.
  if (!item) return <Navigate to={link(items[0].id)} replace />;

  function goNext(): void {
    if (i < items.length - 1) goTo(items[i + 1].id);
    else {
      finish(fightId, tab);
      navigate(inFight(`/${tab}`));
    }
  }

  const top = (
    <div className="space-y-3">
      {/* Below lg the card line has its own row, over Back and Next, on every card, so a long phase
          name never moves the question down on one card and not on the next. */}
      <div className="flex flex-col items-start gap-3 lg:flex-row lg:items-center lg:justify-between">
        <p className="text-sm text-muted-foreground">
          <span className="font-semibold text-foreground">{item.phase}</span> · {item.time} · Card {i + 1} of {items.length}
        </p>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" aria-label="Back a Card" disabled={i <= 0} onClick={() => goTo(items[i - 1].id)}>
            <PreviousCardIcon aria-hidden="true" />
            Back
          </Button>
          <Button variant="outline" size="sm" aria-label="Next Card" disabled={i >= items.length - 1} onClick={() => goTo(items[i + 1].id)}>
            Next
            <NextCardIcon aria-hidden="true" />
          </Button>
        </div>
      </div>
      <ChipRow label={chipLabel}>
        {chips.map((g) => (
          <Button
            key={g.name}
            variant={g.ids.includes(item.id) ? "default" : "outline"}
            size="sm"
            className="shrink-0 rounded-full"
            aria-current={g.ids.includes(item.id) ? "true" : undefined}
            onClick={() => goTo(g.ids[0])}
          >
            {g.name}
          </Button>
        ))}
      </ChipRow>
    </div>
  );

  return (
    <>
      {/* The card's chip names it: its mechanic. */}
      <PageTitle detail={chips.find((g) => g.ids.includes(item.id))?.name} />
      <QuestionCard
        key={`${item.id}-${role}`}
        item={item}
        you={role}
        previewAnswers={previewAnswers}
        top={top}
        onAnswer={(correct) => record({ fightId, role, id: item.id, correct, tab })}
        onNext={goNext}
        focusQuestion={moved}
      />
    </>
  );
}
