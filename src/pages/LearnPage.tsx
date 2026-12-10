// The Learn page (/learn/<card>): what each mechanic does, what you do in it, and what comes next.
// A mechanic card has an arena picture; a timeline card, the fight timeline at that moment, the
// way the cactbot overlay shows it. You pick an answer (on a picture, you see it there), then
// lock it in.
import { useMemo } from "react";
import { QuizDeck } from "../components/quiz/QuizDeck";

import { useFight } from "../hooks/useFight";
import { learnDeck } from "../lib/learnDeck";

export function LearnPage() {
  const fight = useFight();
  const { cards, chips } = useMemo(() => learnDeck(fight), [fight]);
  // QuizDeck draws the title: it knows the card.
  return <QuizDeck tab="learn" items={cards} chips={chips} chipLabel="Go to a Mechanic" previewAnswers />;
}
