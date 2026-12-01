// The HUD: the prompt above the arena, and the boss's cast bar.

import { activeSeg, askFrom, type FightState, lookHold, showingResult, upcoming } from "./clock";
import { CAST_MAX, TIMELINE_KEEP, URGENT } from "./times";

/** The prompt above the arena: its look, the number on its left, and its text, plus the countdown
    ring around the boss (null to hide it). */
export interface Prompt {
  look: "ask" | "urgent" | "idle" | "ok" | "bad" | "later";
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
  const si = activeSeg(f, s.t);
  const g = si >= 0 ? f.segs[si] : null;
  const j = g ? s.results[si].length : 0;
  const held = lookHold(s, si);
  if (g && showingResult(s, g, j)) {
    // The run: the result of the step you just answered, before the next question.
    const x = s.results[si][j - 1];
    const ahead = Boolean(g.scene.steps[j - 1].lookAhead);
    const text = x.ok
      ? "Correct"
      : x.missed
        ? "Too slow"
        : ahead
          ? "Not there. Look Ahead: the purple one is the first weapon."
          : `Not there. ${x.why ?? "The green area was correct."}`;
    return { look: x.ok ? "ok" : "bad", count: x.ok ? "✓" : "✗", text, ring: null };
  }
  if (g && held >= 0) {
    // Look ahead: the first line of the look-ahead answer, up to its first colon or full stop.
    const a = g.scene.steps[held].a[0];
    const cut = a.search(/[:.]/);
    const what = cut > 0 ? a.slice(0, cut) : a;
    return { look: "later", count: "✓", text: `Look ahead: ${what.charAt(0).toLowerCase()}${what.slice(1)}.`, ring: null };
  }
  if (g && j < g.due.length && s.t < askFrom(g, j))
    // The tell: a weapon question waits for the boss to turn to the first weapon.
    return { look: "idle", count: "", text: "Watch the boss: the arrow on his ring turns to the first weapon.", ring: null };
  if (g && j < g.due.length) {
    const left = Math.max(0, g.due[j] - s.t);
    const start = j ? g.due[j - 1] : g.from;
    // On the player you watch, so the prompt gives the correct move, and nothing turns red.
    const watch = s.mode === "watch";
    const urgent = left <= URGENT && !s.paused && !watch;
    return {
      look: urgent ? "urgent" : "ask",
      count: s.paused ? `${j + 1}/${g.due.length}` : left.toFixed(1),
      // The HUD has room for the move itself: the first line of the answer.
      text: watch ? g.scene.steps[j].a[0] : g.scene.steps[j].q,
      ring: s.paused ? null : { empty: 1 - Math.min(1, left / Math.max(0.1, g.due[j] - start)), urgent: left <= URGENT && !watch },
    };
  }
  const nx = upcoming(f, s.t);
  const text = g
    ? `Done. ${nx ? `Next: ${nx.title}` : "No more mechanics"}`
    : nx
      ? `Next: ${nx.title} in ${Math.ceil(nx.from - s.t)} s`
      : "No more mechanics";
  return { look: "idle", count: "", text, ring: null };
}

/** The cast bar: the next timeline line. It fills from the line before it, like a cast that
    starts when the last one ends, but never over more than CAST_MAX seconds. */
export interface Cast {
  casting: boolean;
  fill: number;
  name: string;
  left: string;
}

/** The cast bar at the fight state's time (see Cast). */
export function castOf(s: FightState): Cast {
  const k = s.lines.findIndex((e) => e.t > s.t - TIMELINE_KEEP);
  const e = k >= 0 ? s.lines[k] : null;
  if (!e) return { casting: false, fill: 0, name: "No more casts", left: "" };
  const left = e.t - s.t;
  const span = Math.max(1, Math.min(CAST_MAX, e.t - (k > 0 ? s.lines[k - 1].t : 0)));
  const casting = left <= span;
  return {
    casting,
    fill: casting ? Math.min(1, 1 - left / span) : 0,
    name: casting ? e.name : `Next: ${e.name}`,
    left: left > 0 ? (casting ? left.toFixed(1) : `${Math.round(left)} s`) : "",
  };
}
