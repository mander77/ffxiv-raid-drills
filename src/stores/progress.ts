// Your progress: how you did on each question and drill, for each slot, kept in this browser, and
// the round you are on in each tab, kept until you reload the page.
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { Score, SlotName } from "../types";

/** The round on one tab: the answers so far and how many were correct, for one slot, and the card
    you were on (`current`), so the tab opens there again. `finished` is true after the last card. */
export interface Round {
  slot: SlotName | null;
  done: number;
  correct: number;
  current: string | null;
  finished: boolean;
}

/** The tabs that count a round: Learn, Timeline and Practice. */
export type RoundTab = "learn" | "timeline" | "practice";

/** The scores of one slot, by question or drill id. */
export type SlotScores = Record<string, Score>;
/** The scores of every slot. The correct answers differ by slot, so each slot keeps its own.
    TS note: Partial<Record<SlotName, X>> is an object that may have a key for each slot, like a C#
    Dictionary<SlotName, X> that starts empty. */
export type Scores = Partial<Record<SlotName, SlotScores>>;

/** The scores and the rounds of every fight, by fight id. */
export type FightScores = Partial<Record<string, Scores>>;
type FightRounds = Partial<Record<string, Record<RoundTab, Round>>>;

/** The scores of a slot with no answers yet. One shared object, so a selector that reads it
    gives the same value each time. */
const NO_SCORES: SlotScores = {};

/** One answer to count: to which question or drill (`id`) of which fight, for which slot, and
    whether it was correct. */
export interface Answer {
  fightId: string;
  slot: SlotName;
  id: string;
  correct: boolean;
}

/** The scores with one more answer to question or drill id, for slot. */
function withAnswer(scores: Scores, { slot, id, correct }: Answer): Scores {
  const mine = scores[slot] ?? NO_SCORES;
  const was = mine[id] ?? { seen: 0, correct: 0 };
  return { ...scores, [slot]: { ...mine, [id]: { seen: was.seen + 1, correct: was.correct + (correct ? 1 : 0) } } };
}

/** Every fight's scores, with one more answer in one fight. */
const withFightAnswer = (all: FightScores, a: Answer): FightScores => ({
  ...all,
  [a.fightId]: withAnswer(all[a.fightId] ?? {}, a),
});

const NEW_ROUND: Round = { slot: null, done: 0, correct: 0, current: null, finished: false };
const NO_ROUNDS: Record<RoundTab, Round> = { learn: NEW_ROUND, timeline: NEW_ROUND, practice: NEW_ROUND };

/** Every fight's rounds, with one tab's round in one fight changed by `change`. */
function withRound(all: FightRounds, fightId: string, tab: RoundTab, change: (r: Round) => Round): FightRounds {
  const rounds = all[fightId] ?? NO_ROUNDS;
  return { ...all, [fightId]: { ...rounds, [tab]: change(rounds[tab]) } };
}

interface ProgressState {
  scores: FightScores;
  rounds: FightRounds;
  /** Count an answer to a question or drill of a fight, in its score and in the round of its
      tab. A round belongs to one slot: an answer for another slot starts a new round. */
  record: (answer: Answer & { tab: RoundTab }) => void;
  /** Count an answer in its score only, for the quick round and the run on Pressure, which keep
      their own count. */
  score: (answer: Answer) => void;
  /** Remember the card you are on in a tab. */
  visit: (fightId: string, tab: RoundTab, current: string) => void;
  /** End the round of a tab, after its last card. */
  finish: (fightId: string, tab: RoundTab) => void;
  /** Start the round of a tab again, from its first card. */
  newRound: (fightId: string, tab: RoundTab) => void;
  /** Erase every score and round of a fight, of every slot. */
  reset: (fightId: string) => void;
}

export const useProgressStore = create<ProgressState>()(
  persist(
    (set) => ({
      scores: {},
      rounds: {},
      record: ({ tab, ...answer }) =>
        set((st) => ({
          scores: withFightAnswer(st.scores, answer),
          rounds: withRound(st.rounds, answer.fightId, tab, (r) => {
            const { slot, correct } = answer;
            const round = r.slot === slot ? r : { ...r, slot, done: 0, correct: 0 };
            return { ...round, done: round.done + 1, correct: round.correct + (correct ? 1 : 0) };
          }),
        })),
      score: (answer) => set((st) => ({ scores: withFightAnswer(st.scores, answer) })),
      visit: (fightId, tab, current) =>
        set((st) => {
          const r = roundOf(st, fightId, tab);
          return r.current === current && !r.finished
            ? st
            : { rounds: withRound(st.rounds, fightId, tab, (was) => ({ ...was, current, finished: false })) };
        }),
      finish: (fightId, tab) => set((st) => ({ rounds: withRound(st.rounds, fightId, tab, (r) => ({ ...r, finished: true })) })),
      newRound: (fightId, tab) => set((st) => ({ rounds: withRound(st.rounds, fightId, tab, () => NEW_ROUND) })),
      reset: (fightId) => set((st) => ({ scores: { ...st.scores, [fightId]: {} }, rounds: { ...st.rounds, [fightId]: NO_ROUNDS } })),
    }),
    {
      name: "raid-drills-progress",
      storage: createJSONStorage(() => localStorage),
      // Keep the scores; a round starts again with each visit.
      partialize: (st) => ({ scores: st.scores }),
      // The shape of the saved data. Version 2 keeps the scores of each fight. Saved data of
      // version 1 is dropped: it had no fights. At the next version bump, write a migrate that
      // keeps the scores.
      version: 2,
      migrate: () => ({ scores: {} }),
      // Saved scores that are not an object (an edited or broken value) fall back to none.
      merge: (saved, current) => {
        const scores = (saved as Partial<ProgressState> | undefined)?.scores;
        return { ...current, scores: typeof scores === "object" && scores !== null ? scores : {} };
      },
    },
  ),
);

/** The scores of one slot in one fight, for a selector:
    useProgressStore((st) => scoresOf(st, fightId, slot)). */
export function scoresOf(st: Pick<ProgressState, "scores">, fightId: string, slot: SlotName): SlotScores {
  return st.scores[fightId]?.[slot] ?? NO_SCORES;
}

/** The round of one tab in one fight, for a selector. */
export function roundOf(st: Pick<ProgressState, "rounds">, fightId: string, tab: RoundTab): Round {
  return st.rounds[fightId]?.[tab] ?? NEW_ROUND;
}
