// Questions: Learn's mechanic and timeline cards, their pictures and answers.

import type { Lines, Phase, TakeTether } from "./drills";
import type { Boss, Overlay } from "./overlays";
import type { Role } from "./party";
import type { Point, ZoneShape } from "./zones";

/** What one answer looks like on the arena, correct or incorrect: the pieces it adds, and the spots
    it marks. All answers draw in the same neutral colour, so a preview never gives away the answer. */
export interface Preview {
  pieces: Overlay[];
  zones?: ZoneShape[];
}

/** An arena picture for a quiz question. `overlays` and `boss` always show. `before` shows
    until you answer, unless an answer preview replaces it. After the answer, `after` draws what
    the mechanic does and the green `answer` zones show the correct spot. `options` holds one
    preview per answer, in the order the question lists them. `note` is a caption. */
export interface Picture {
  overlays: Overlay[];
  boss?: Boss;
  split?: boolean;
  before?: Overlay[];
  after?: Overlay[];
  answer?: ZoneShape[];
  options?: Preview[];
  note?: string;
  /** Where the players stand on the answer picture, you among them when the picture does not draw
      you itself. A player the picture draws itself keeps their own mark. */
  party?: Partial<Record<Role, Point>>;
  /** For a picture with tethers. `party`: the other players' tethers on the answer picture, each
      tethered player's portal; each runs to where that player stands in `party`, lighter than
      yours. `take`: tethers a player takes; each runs to its player once the picture has them on
      its line (their mark, or on the answer their spot in `party`), else to its rock. */
  tethers?: { party?: Partial<Record<Role, Point>>; take?: readonly TakeTether[] };
}

export interface Option {
  /** The answer, as its button shows it. */
  text: string;
  correct?: boolean;
}
export interface Question {
  prompt: string;
  options: Option[];
  why: Lines;
  rule: Lines;
  src?: string;
}
export interface QuizItem {
  id: string;
  order: number;
  /** The card's phase. A timeline card's is the phase of the ability nearest its time. */
  phase: Phase;
  time: string;
  build: (role: Role) => Question;
}

/** How often you answered one question or drill (`seen`), and how often you were correct. */
export interface Score {
  seen: number;
  correct: number;
}
