// What every area's Learn cards share.

import type { Question, QuizItem, Role } from "../../../../../types";
import type { Phase } from "../../timeline";

/** One mechanic's Learn cards, for the chip over a card: a chip jumps to the first card of its
    mechanic. */
export interface LearnGroup {
  name: string;
  cards: QuizItem[];
}

/** A Learn card. */
export function mq(id: string, order: number, phase: Phase, time: string, build: (role: Role) => Question): QuizItem {
  return { id, order, phase, time, build };
}
