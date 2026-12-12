// The HUD: the prompt above the arena, and the boss's cast bar.

import { activeSeg, askFrom, crowdAt, type FightState, lookHold, showingResult, upcoming } from "./clock";
import { CAST_MAX, TIMELINE_KEEP, URGENT } from "./times";

/** What the prompt and Watch's panel say while a crowd mechanic is on: one you do not play
    (Fight.crowd), so you have nothing to do. The owner's wording. */
export const CROWD_LINE = "You do not resolve this mechanic.";

/** The prompt above the arena: its tone (its colours), the badge on its left, and its text, plus the countdown
    ring around the boss (null to hide it). */
export interface Prompt {
  tone: "ask" | "urgent" | "idle" | "correct" | "incorrect" | "later";
  count: string;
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
  const si = activeSeg(f, s.time);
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
    return { tone: x.correct ? "correct" : "incorrect", count: x.correct ? "✓" : "✗", text, ring: null };
  }
  if (seg && held >= 0) {
    // Look Ahead: the first line of the look-ahead answer, up to its first colon or full stop.
    const a = seg.scene.steps[held].answer[0];
    const cut = a.search(/[:.]/);
    const what = cut > 0 ? a.slice(0, cut) : a;
    return { tone: "later", count: "✓", text: `Look Ahead: ${what.charAt(0).toLowerCase()}${what.slice(1)}.`, ring: null };
  }
  if (seg && j < seg.due.length && s.time < askFrom(seg, j))
    // The tell: a weapon question waits for the boss to turn to the first weapon.
    return {
      tone: "idle",
      count: "",
      text: "Watch the boss: the arrow on his ring turns to the first weapon.",
      ring: null,
    };
  if (seg && j < seg.due.length) {
    const left = Math.max(0, seg.due[j] - s.time);
    const start = j ? seg.due[j - 1] : seg.from;
    // On the player you watch, so the prompt gives the correct move, and nothing turns red.
    const watch = s.mode === "watch";
    const urgent = left <= URGENT && !s.paused && !watch;
    return {
      tone: urgent ? "urgent" : "ask",
      // Paused, the badge says which step this is. Playing, it shows nothing in the run: the cast
      // bar counts the time to click (castOf).
      count: s.paused ? `${j + 1}/${seg.due.length}` : watch ? left.toFixed(1) : "",
      // The HUD has room for the move itself: the first line of the answer.
      text: watch ? seg.scene.steps[j].answer[0] : seg.scene.steps[j].question,
      ring: s.paused ? null : { empty: 1 - Math.min(1, left / Math.max(0.1, seg.due[j] - start)), urgent: left <= URGENT && !watch },
    };
  }
  if (!seg && crowdAt(f, s.time)) return { tone: "idle", count: "", text: CROWD_LINE, ring: null };
  // Between mechanics: the next mechanic, named apart from the cast bar's next cast. No seconds:
  // the run's 3-2-1 over the arena counts them.
  const upNext = upcoming(f, s.time);
  const next = upNext ? `Next mechanic: ${upNext.title}` : "No more mechanics";
  return { tone: "idle", count: "", text: seg ? `Done. ${next}` : next, ring: null };
}

/** The cast bar: the next timeline line. It fills from the line before it, like a cast that
    starts when the last one ends, but never over more than CAST_MAX seconds.
    In the run, while a step is asked, it is the time to click instead: it names the hit the step
    is scored at and fills toward it with the countdown ring, so the bar ends when the time to
    click does. The boss's own cast often ends seconds before that hit, so a bar on the cast told
    you to click too soon. Between steps the run's bar shows no seconds: the run skips the quiet
    time between mechanics, so a wait in seconds would be wrong. */
export interface Cast {
  casting: boolean;
  fill: number;
  name: string;
  left: string;
}

/** The run: the step asked now, its mechanic and the time its countdown starts, or null. Paused,
    the step stays asked. */
function askedStep(s: FightState): { si: number; j: number; start: number } | null {
  if (s.mode !== "run") return null;
  const si = activeSeg(s.fight, s.time);
  const seg = si >= 0 ? s.fight.segs[si] : null;
  const j = seg ? s.results[si].length : 0;
  if (!seg || j >= seg.due.length || s.time < askFrom(seg, j) || showingResult(s, seg, j)) return null;
  return { si, j, start: j ? seg.due[j - 1] : seg.from };
}

/** The name of the hit at `due`: the timeline's hit at that time, or its cast, or the mechanic. */
function hitNameAt(s: FightState, due: number, title: string): string {
  const at = s.lines.filter((e) => Math.abs(e.time - due) < 0.05);
  return (at.find((e) => !e.cast) ?? at[0])?.name ?? title;
}

/** The cast bar at the fight state's time (see Cast). */
export function castOf(s: FightState): Cast {
  const asked = askedStep(s);
  if (asked) {
    const seg = s.fight.segs[asked.si];
    const due = seg.due[asked.j];
    const left = Math.max(0, due - s.time);
    return {
      casting: true,
      fill: Math.min(1, 1 - left / Math.max(0.1, due - asked.start)),
      name: hitNameAt(s, due, seg.title),
      left: `${left.toFixed(1)} s to click`,
    };
  }
  const index = s.lines.findIndex((e) => e.time > s.time - TIMELINE_KEEP);
  const e = index >= 0 ? s.lines[index] : null;
  if (!e) return { casting: false, fill: 0, name: "No more casts", left: "" };
  const left = e.time - s.time;
  const span = Math.max(1, Math.min(CAST_MAX, e.time - (index > 0 ? s.lines[index - 1].time : 0)));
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
