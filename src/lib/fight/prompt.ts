// The HUD: the prompt above the arena, and the boss's cast bar.

import { activeSeg, askFrom, type FightState, lookHold, showingResult, upcoming } from "./clock";
import { CAST_MAX, TIMELINE_KEEP, URGENT } from "./times";

/** The prompt above the arena: its tone (its colours), the badge on its left, and its text, plus the countdown
    ring around the boss (null to hide it). */
export interface Prompt {
  tone: "ask" | "urgent" | "idle" | "correct" | "incorrect" | "later";
  count: string;
  /** Whether `count` is the time left to click: the one clock the run shows while a step is asked. */
  toClick: boolean;
  text: string;
  /** How much of the ring has emptied, from 0 to 1, and whether it is red. */
  ring: { empty: number; urgent: boolean } | null;
}

/** A step's question as the player shows it. You watch there and do not click, so "Click it." goes,
    and "Click where the party stacks." reads "Where the party stacks.". */
export function watchQuestion(q: string): string {
  return q
    .replace(/\s*Click it\.$/, "")
    .replace(/(^|\. )Click (\S)/g, (_m, before: string, first: string) => before + first.toUpperCase())
    .replace(/: click /g, ": ");
}

/** The prompt above the arena at the fight state's time: a result, a question, a tell or what comes next. */
export function promptOf(s: FightState): Prompt {
  const f = s.fight;
  const si = activeSeg(f, s.t);
  const seg = si >= 0 ? f.segs[si] : null;
  const j = seg ? s.results[si].length : 0;
  const held = lookHold(s, si);
  if (seg && showingResult(s, seg, j)) {
    // The run: the result of the step you just answered, before the next question.
    const x = s.results[si][j - 1];
    const ahead = Boolean(seg.scene.steps[j - 1].lookAhead);
    const text = x.correct
      ? "Correct"
      : x.missed
        ? "Too slow"
        : ahead
          ? "Not there. Look Ahead: the purple one is the first weapon."
          : `Not there. ${x.why ?? "The green area was correct."}`;
    return { tone: x.correct ? "correct" : "incorrect", count: x.correct ? "✓" : "✗", toClick: false, text, ring: null };
  }
  if (seg && held >= 0) {
    // Look ahead: the first line of the look-ahead answer, up to its first colon or full stop.
    const a = seg.scene.steps[held].answer[0];
    const cut = a.search(/[:.]/);
    const what = cut > 0 ? a.slice(0, cut) : a;
    return { tone: "later", count: "✓", toClick: false, text: `Look ahead: ${what.charAt(0).toLowerCase()}${what.slice(1)}.`, ring: null };
  }
  if (seg && j < seg.due.length && s.t < askFrom(seg, j))
    // The tell: a weapon question waits for the boss to turn to the first weapon.
    return {
      tone: "idle",
      count: "",
      toClick: false,
      text: "Watch the boss: the arrow on his ring turns to the first weapon.",
      ring: null,
    };
  if (seg && j < seg.due.length) {
    const left = Math.max(0, seg.due[j] - s.t);
    const start = j ? seg.due[j - 1] : seg.from;
    // On the player you watch, so the prompt gives the correct move, and nothing turns red.
    const watch = s.mode === "watch";
    const urgent = left <= URGENT && !s.paused && !watch;
    return {
      tone: urgent ? "urgent" : "ask",
      // Paused, the badge says which step this is; playing, the seconds left to click.
      count: s.paused ? `${j + 1}/${seg.due.length}` : `${left.toFixed(1)} s`,
      toClick: !s.paused,
      // The HUD has room for the move itself: the first line of the answer.
      text: watch ? seg.scene.steps[j].answer[0] : seg.scene.steps[j].question,
      ring: s.paused ? null : { empty: 1 - Math.min(1, left / Math.max(0.1, seg.due[j] - start)), urgent: left <= URGENT && !watch },
    };
  }
  // Between mechanics: the next mechanic, named apart from the cast bar's next cast. No seconds:
  // the run's 3-2-1 over the arena counts them.
  const upNext = upcoming(f, s.t);
  const next = upNext ? `Next mechanic: ${upNext.title}` : "No more mechanics";
  return { tone: "idle", count: "", toClick: false, text: seg ? `Done. ${next}` : next, ring: null };
}

/** The cast bar: the next timeline line. It fills from the line before it, like a cast that
    starts when the last one ends, but never over more than CAST_MAX seconds. In the run it shows
    no seconds: the prompt's are the time to click, the casts coming up count down the casts, and
    the run skips the quiet time between mechanics, so a wait in seconds would be wrong. */
export interface Cast {
  casting: boolean;
  fill: number;
  name: string;
  left: string;
}

/** The cast bar at the fight state's time (see Cast). */
export function castOf(s: FightState): Cast {
  const index = s.lines.findIndex((e) => e.t > s.t - TIMELINE_KEEP);
  const e = index >= 0 ? s.lines[index] : null;
  if (!e) return { casting: false, fill: 0, name: "No more casts", left: "" };
  const left = e.t - s.t;
  const span = Math.max(1, Math.min(CAST_MAX, e.t - (index > 0 ? s.lines[index - 1].t : 0)));
  const casting = left <= span;
  const run = s.mode === "run";
  return {
    casting,
    fill: casting ? Math.min(1, 1 - left / span) : 0,
    // The run says "Next cast", apart from the prompt's next mechanic.
    name: casting ? e.name : `${run ? "Next cast" : "Next"}: ${e.name}`,
    left: run || left <= 0 ? "" : casting ? left.toFixed(1) : `${Math.round(left)} s`,
  };
}
