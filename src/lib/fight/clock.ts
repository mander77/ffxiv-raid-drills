// The fight clock: the state of one run, where the fight is, and moving the clock. When a step
// can be answered, when the run skips ahead, when a result shows, and the 3-2-1 before a mechanic.

import type { Fight, FightSeg, Hit, Point, StepResult } from "../../types";
import { clickRoute, correctRoute, type Stop, showOf } from "../route";
import { scoreClick } from "../scoring";
import { CAST_GO_LEAD, LEAD, LOOK_SHOW, RESULT_HOLD, RESULT_SHOW, TELL_HOLD, TURN_SHOW } from "./times";

/* ---------- the state of one run of the fight clock ---------- */

/** run: you click, like a game. watch: the correct moves play by themselves. */
export type FightMode = "run" | "watch";
/** A click in the run: mechanic si, step j, fight time t, arena spot p. */
export interface Click {
  si: number;
  j: number;
  t: number;
  p: Point;
}
/** A line of the fight timeline. */
export type TimelineLine = Fight["events"][number];

export interface FightState {
  mode: FightMode;
  fight: Fight;
  /** The fight time, in seconds. */
  t: number;
  paused: boolean;
  /** The run: the fight time of your last answer, so its result shows for a moment. */
  answeredAt: number;
  /** The run: stop at each new mechanic, so you can look before the clock runs. */
  stops: boolean;
  /** The run: the last mechanic it stopped at. */
  stoppedAt: number;
  /** The run: stopped at a new mechanic, waiting for Go. */
  look: boolean;
  /** One list of answers per mechanic. */
  results: StepResult[][];
  /** The run: your clicks, for the route your marker runs. */
  clicks: Click[];
  /** Every hit of the fight, in time order. */
  hits: Hit[];
  /** The first hit that has not shown yet. */
  nextHit: number;
  /** The timeline lines that show: cactbot's "--sync--" markers are left out. */
  lines: TimelineLine[];
  /** The route the marker runs: the correct spots (watch) or your clicks (run). */
  route: Stop[];
}

/** A new run of the clock. The run starts LEAD seconds before the first mechanic, as after each
    skip, so it opens with the 3-2-1 of the first mechanic. */
export function newFightState(mode: FightMode, fight: Fight, opts: { paused?: boolean; stops?: boolean } = {}): FightState {
  const t = mode === "run" ? Math.max(0, fight.segs[0].from - LEAD) : 0;
  const hits = fight.hits;
  return {
    mode,
    fight,
    t,
    paused: opts.paused ?? false,
    answeredAt: Number.NEGATIVE_INFINITY,
    stops: mode === "run" && (opts.stops ?? false),
    stoppedAt: -1,
    look: false,
    results: fight.segs.map(() => []),
    clicks: [],
    hits,
    nextHit: firstHitAfter(hits, t),
    lines: fight.events.filter((e) => !e.name.startsWith("--")),
    route: mode === "watch" ? correctRoute(fight) : clickRoute(fight, []),
  };
}

/* ---------- where the fight is ---------- */

/** The mechanic on the arena at time t, or -1 between mechanics. A mechanic stays 3 seconds after
    its last hit. */
export function activeSeg(f: Fight, t: number): number {
  for (let i = f.segs.length - 1; i >= 0; i--) {
    const g = f.segs[i];
    if (t >= g.from) return t <= g.due[g.due.length - 1] + 3 ? i : -1;
  }
  return -1;
}
/** The mechanic after mechanic si, or null after the last one. */
export const nextSeg = (f: Fight, si: number): FightSeg | null => f.segs[si + 1] ?? null;
/** The first mechanic that starts after time t. */
export const upcoming = (f: Fight, t: number): FightSeg | undefined => f.segs.find((x) => x.from > t);
/** The index of the first hit after time t, or hits.length when none is left. */
function firstHitAfter(hits: readonly Hit[], t: number): number {
  const i = hits.findIndex((h) => h.t > t);
  return i < 0 ? hits.length : i;
}

/** The moment step j of a mechanic can be answered, on the player: the first step once the
    mechanic is on the floor (for the weapons, once the boss has turned to the first one), a later
    step once the hit before it landed and the boss turned to the next weapon. Always before the
    step's hit. Used to go to a mechanic while paused. */
export function askAt(f: Fight, g: FightSeg, j: number): number {
  const ready = j === 0 ? (g.turn ? g.turn.at + TURN_SHOW : g.from) : g.due[j - 1] + f.turnAfter + TURN_SHOW;
  return Math.max(g.from, Math.min(g.due[j] - 0.1, ready));
}

/** When the boss lands on the weapon of step j, or undefined when step j is not a weapon he
    jumps to. The fight's jump times are for its last steps. */
export function jumpAt(g: FightSeg, j: number): number | undefined {
  if (!g.jumps) return undefined;
  const k = j - (g.due.length - g.jumps.length);
  return k >= 0 ? g.jumps[k] : undefined;
}

/** The player: when it gives the correct move of step j. At its hit, or a look-ahead step
    LOOK_SHOW seconds before it, or the last step of an attack that hits several times at its
    first hit (FightSeg.firstHit). */
export function watchAt(g: FightSeg, j: number): number {
  if (g.scene.steps[j].lookAhead) return Math.max(g.from, g.due[j] - LOOK_SHOW);
  if (g.firstHit != null && j === g.due.length - 1) return g.firstHit;
  return g.due[j];
}

/** The player: where a click on step chip j goes. CAST_GO_LEAD seconds before its correct move,
    as for a cast coming up, but not before the step is asked, and never past its move, so you
    land on step j itself. */
export function stepGoAt(f: Fight, g: FightSeg, j: number): number {
  const asked = Math.max(askAt(f, g, j), j > 0 ? watchAt(g, j - 1) : g.from);
  const move = watchAt(g, j);
  return Math.min(move - 0.05, Math.max(asked, move - CAST_GO_LEAD));
}

/** The tell: when step j of a mechanic can be answered in the run. A weapon that waits for the
    boss's turn waits TELL_HOLD seconds more, so you see the arrow swing. */
export function askFrom(g: FightSeg, j: number): number {
  const s = showOf(g, j);
  return s > g.from ? s + TELL_HOLD : s;
}

/** The result hold: in the run, after you answer a step that is not the last of its mechanic (n
    steps answered), its result shows for RESULT_SHOW seconds before the next question. */
export const showingResult = (s: FightState, g: FightSeg, n: number): boolean =>
  s.mode === "run" && n > 0 && n < g.due.length && s.t < s.answeredAt + RESULT_SHOW;

/** Look ahead: on the player, from the early answer of a look-ahead step until its due time,
    the answer holds the screen. Returns that step, or -1. */
export function lookHold(s: FightState, si: number): number {
  if (s.mode !== "watch" || si < 0) return -1;
  const g = s.fight.segs[si];
  const j = s.results[si].length - 1;
  return j >= 0 && g.scene.steps[j].lookAhead && s.t < g.due[j] ? j : -1;
}

/** The countdown: the 3-2-1 before a mechanic in the run, in its last LEAD seconds, while no step
    is asked. Returns the number to show and the mechanic's name, or null. */
export function countdownOf(s: FightState): { n: number; name: string } | null {
  if (s.mode !== "run") return null;
  const si = activeSeg(s.fight, s.t);
  const g = si >= 0 ? s.fight.segs[si] : null;
  if (g && s.results[si].length < g.due.length) return null;
  const nx = upcoming(s.fight, s.t);
  const left = nx ? nx.from - s.t : 0;
  return nx && left > 0 && left <= LEAD ? { n: Math.ceil(left), name: nx.title } : null;
}

/* ---------- moving the clock ---------- */

/** Set the clock to `to` without showing the hits in between. */
function jump(s: FightState, to: number): void {
  s.t = to;
  s.nextHit = firstHitAfter(s.hits, to);
}

/** Go to any moment on the player. Back: the answers to hits after that moment are forgotten.
    Forward: the next frames fill in the correct moves it jumped over. */
export function seek(s: FightState, to: number): void {
  const t = Math.max(0, Math.min(s.fight.end, to));
  if (t < s.t)
    s.fight.segs.forEach((g, si) => {
      const res = s.results[si];
      // An answer goes when the time is before it: its hit, or on the player, when it gave it.
      const at = (j: number): number => (s.mode === "watch" ? watchAt(g, j) : g.due[j]);
      while (res.length && at(res.length - 1) > t) res.pop();
    });
  jump(s, t);
}

/** What answering a step did: correct, incorrect or too slow, and, when it finished a mechanic in the
    run, the drill whose score it counts for. */
export interface Answered {
  kind: "ok" | "bad" | "slow";
  scored: { drill: string; allCorrect: boolean } | null;
}

/** Answer the next step of mechanic si: a click at p, the correct spot (p null), or a step you were
    too slow for. In the run, your marker runs to each spot you click. */
export function answerFightStep(s: FightState, si: number, p: Point | null, missed = false): Answered | null {
  const g = s.fight.segs[si];
  const res = s.results[si];
  const step = g.scene.steps[res.length];
  const result = step ? scoreClick(step, res, g.k, p, missed) : null;
  if (!result) return null;
  const { ok } = result;
  res.push({ ...result, missed });
  if (s.mode !== "run") return { kind: ok ? "ok" : "bad", scored: null };
  s.answeredAt = s.t;
  if (p) {
    s.clicks.push({ si, j: res.length - 1, t: s.t, p });
    s.route = clickRoute(s.fight, s.clicks);
  }
  const scored = res.length === g.due.length && g.drills[0] ? { drill: g.drills[0], allCorrect: res.every((x) => x.ok) } : null;
  return { kind: ok ? "ok" : missed ? "slow" : "bad", scored };
}

/** Can a click in the run answer now? Not while paused, not before the question shows (a weapon
    only once the boss turns to the first one), and not while the last result shows. */
export function clickTarget(s: FightState): number {
  if (s.mode !== "run" || s.paused) return -1;
  const si = activeSeg(s.fight, s.t);
  const g = si >= 0 ? s.fight.segs[si] : null;
  const j = g ? s.results[si].length : 0;
  if (!g || j >= g.due.length || s.t < askFrom(g, j) || showingResult(s, g, j)) return -1;
  return si;
}

/** What one frame of the clock did. */
export interface Tick {
  /** The hits the clock passed, to show. */
  hits: Hit[];
  /** The steps it answered by itself (watch) or missed (run). */
  answers: Answered[];
  /** The fight is over. */
  done: boolean;
}

/** Move the clock on by dt seconds of real time and apply the rules:
    - The skip: in the run, after your last click on a mechanic its last hit lands at once; once
      its result has shown for RESULT_HOLD seconds, or with nothing on the floor, the run goes on
      to LEAD seconds before the next mechanic, and it ends after the last one.
    - Watch the correct moves answers each step at its hit (a look-ahead step LOOK_SHOW seconds
      early), with the spot the marker ran to. In the run, a step not answered by its hit is too
      slow.
    - "Stop at each new mechanic": in the run, when a mechanic appears, the clock waits for Go. */
export function tickFight(s: FightState, dt: number, speed: number): Tick {
  const f = s.fight;
  const out: Tick = { hits: [], answers: [], done: false };
  if (!s.paused) s.t += dt * (s.mode === "run" ? 1 : speed);
  if (s.mode === "run" && !s.paused) {
    const si = activeSeg(f, s.t);
    const g = si >= 0 ? f.segs[si] : null;
    const last = g ? g.due[g.due.length - 1] : 0;
    const done = g != null && s.results[si].length >= g.due.length;
    if (done && s.t < last - 0.05) jump(s, last - 0.05);
    else if (!g || (done && s.t >= last + RESULT_HOLD)) {
      const nx = upcoming(f, s.t);
      if (!nx) return { ...out, done: true };
      if (nx.from - s.t > LEAD) jump(s, nx.from - LEAD);
    }
  }
  while (s.nextHit < s.hits.length && s.hits[s.nextHit].t <= s.t) out.hits.push(s.hits[s.nextHit++]);
  f.segs.forEach((g, si) => {
    const j = s.results[si].length;
    if (j >= g.due.length || s.t < g.from) return;
    const at = s.mode === "watch" ? watchAt(g, j) : g.due[j];
    if (s.mode === "watch" && s.t >= at) {
      const a = answerFightStep(s, si, s.route.find((x) => x.si === si && x.j === j)?.p ?? null);
      if (a) out.answers.push(a);
      return;
    }
    if (s.t < g.due[j]) return;
    const a = answerFightStep(s, si, null, true);
    if (a) out.answers.push(a);
  });
  if (s.t >= f.end) return { ...out, done: true };
  if (s.stops && !s.paused) {
    const si = activeSeg(f, s.t);
    if (si > s.stoppedAt && s.results[si].length === 0) {
      s.stoppedAt = si;
      s.paused = true;
      s.look = true;
    }
  }
  return out;
}
