// Learn's deck: the mechanic cards and the timeline cards ("what comes next") in one list, by
// time, with one chip per mechanic over them.
import type { FightData, QuizItem } from "../types";
import { inFightOrder } from "./practice";
import { firstSec } from "./time";

/** A chip over the cards: its name, and the cards it covers, by id, in deck order. */
export interface ChipGroup {
  name: string;
  ids: string[];
}

/** Learn's cards and chips. The mechanic cards keep their fight order, and each timeline card
    goes in by its time, after the mechanic cards of the same time: it asks what comes after
    them. Each chip is a mechanic; a timeline card goes in the chip of the mechanic card before
    it (the first chip, before any). */
export function learnDeck(fight: FightData): { cards: QuizItem[]; chips: ChipGroup[] } {
  const mechanics = [...fight.learnCards].sort(inFightOrder);
  const timeline = [...fight.timelineCards].sort(inFightOrder);
  const cards: QuizItem[] = [];
  let t = 0;
  for (const card of mechanics) {
    while (t < timeline.length && firstSec(timeline[t].time) < firstSec(card.time)) cards.push(timeline[t++]);
    cards.push(card);
  }
  cards.push(...timeline.slice(t));

  /** The chip of each mechanic card, by card id. */
  const chipOf = new Map(fight.learnGroups.flatMap((g) => g.ids.map((id) => [id, g.name] as const)));
  /** Each card's chip: its own, or the one of the last mechanic card before it. */
  let last = mechanics.length > 0 ? chipOf.get(mechanics[0].id) : undefined;
  const named = cards.map((c) => {
    last = chipOf.get(c.id) ?? last;
    return { id: c.id, chip: last };
  });
  const chips = fight.learnGroups
    .map((g) => ({ name: g.name, ids: named.filter((c) => c.chip === g.name).map((c) => c.id) }))
    .filter((g) => g.ids.length > 0);
  return { cards, chips };
}
