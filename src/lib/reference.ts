// The lookups of the Cheat Sheet's reference (a fight's `reference`): the cards and drills an
// entry names, the answer for your role, and the entries by phase.
import type { Drill, FightData, QuizItem, ReferenceEntry, Role } from "../types";
import { otherLightParty } from "./party";

/** The Learn card with this id. It throws for an id that is not a card, which the tests catch. */
export function learnCard(fight: FightData, id: string): QuizItem {
  const card = fight.learnCards.find((c) => c.id === id);
  if (!card) throw new Error(`No Learn card ${id}`);
  return card;
}

/** The Practice drill with this id. It throws for an id that is not a drill. */
export function practiceDrill(fight: FightData, id: string): Drill {
  const drill = fight.drills.find((m) => m.id === id);
  if (!drill) throw new Error(`No drill ${id}`);
  return drill;
}

/** The Timeline card with this id. It throws for an id that is not a card. */
export function timelineCard(fight: FightData, id: string): QuizItem {
  const card = fight.timelineCards.find((c) => c.id === id);
  if (!card) throw new Error(`No Timeline card ${id}`);
  return card;
}

/** The correct answer of a Learn card for your role, when it is not the same for the same job type in
    the other light party.
    Otherwise undefined: the card's rule already says it for everyone. */
export function roleAnswer(fight: FightData, id: string, role: Role): string | undefined {
  const answerFor = (role: Role): string | undefined =>
    learnCard(fight, id)
      .build(role)
      .options.find((o) => o.correct)?.text;
  const mine = answerFor(role);
  return mine !== answerFor(otherLightParty(role)) ? mine : undefined;
}

/** The phases in fight order, each with its entries. */
export function referenceByPhase(fight: FightData): Array<{ phase: QuizItem["phase"]; entries: ReferenceEntry[] }> {
  const out: Array<{ phase: QuizItem["phase"]; entries: ReferenceEntry[] }> = [];
  for (const e of fight.reference) {
    const phase = learnCard(fight, e.picture).phase;
    const last = out.at(-1);
    if (last?.phase === phase) last.entries.push(e);
    else out.push({ phase, entries: [e] });
  }
  return out;
}
