// The fight clock: its state, where the fight is, and moving the clock. When a step
// can be answered, when the run skips ahead, when a result shows, and the 3-2-1 before a mechanic.
//
// The short names in this file: s is the state of the fight clock (FightState), f the fight,
// seg a segment and si its index in f.segs, j a step's index in its segment (a field calls it
// stepIndex), and time a fight time, in seconds into the fight.

import type { Fight, FightSeg, Hit, Point, StepResult } from "../../types";
import { clickRoute, correctRoute, type Stop, showOf } from "../route";
import { scoreClick } from "../scoring";
import {
  ASK_BEFORE_HIT,
  CAST_GO_LEAD,
  JUST_BEFORE,
  LEAD,
  LOOK_SHOW,
  RESULT_HOLD,
  RESULT_SHOW,
  SEG_STAYS,
  TELL_HOLD,
  TURN_SHOW,
} from "./times";

/* ---------- the state of the fight clock ---------- */

/** run: you click, like a game. watch: the correct moves play by themselves. */
export type FightMode = "run" | "watch";
/** A click in the run: mechanic si, its step stepIndex, the fight time, and the spot you clicked. */
export interface Click {
  si: number;
  stepIndex: number;
  time: number;
  spot: Point;
}
/** The state of the fight clock: the fight, its time, and the answers and clicks so far. It
    changes on every frame, so the fight screen keeps it in a ref (`clockRef`), not in React state. */
export interface FightState {
  mode: FightMode;
  fight: Fight;
  /** The fight time, in seconds. */
  time: number;
  paused: boolean;
  /** The run: the fight time of your last answer, so its result shows for a moment. */
  answeredTime: number;
  /** The run: pause at each new mechanic, so you can look before the clock runs. */
  pauseAtMechanics: boolean;
  /** The run: the last mechanic (its place in Fight.segs) it paused at. */
  pausedAtSeg: number;
  /** The run: stopped at a new mechanic, waiting for you to press Go. */
  waitingForGo: boolean;
  /** One list of answers per mechanic. */
  results: StepResult[][];
  /** The run: your clicks, for the route your marker runs. */
  clicks: Click[];
  /** Every hit of the fight, in time order. */
  hits: Hit[];
  /** The first hit that has not shown yet. */
  nextHit: number;
  /** The timeline lines that show: cactbot's "--sync--" markers are left out. */
  lines: Fight["lines"];
  /** The route the marker runs: the correct spots (watch) or your clicks (run). */
  route: Stop[];
}

/** A new fight clock. The run starts LEAD seconds before the first mechanic, as after each skip,
    so it opens with the 3-2-1 of the first mechanic; the player starts at the pull. */
export function newFightState(mode: FightMode, fight: Fight, opts: { paused?: boolean; pauseAtMechanics?: boolean } = {}): FightState {
  const t = mode === "run" ? Math.max(0, fight.segs[0].from - LEAD) : 0;
  const hits = fight.hits;
  return {
    mode,
    fight,
    time: t,
    paused: opts.paused ?? false,
    answeredTime: Number.NEGATIVE_INFINITY,
    pauseAtMechanics: mode === "run" && (opts.pauseAtMechanics ?? false),
    pausedAtSeg: -1,
    waitingForGo: false,
    results: fight.segs.map(() => []),
    clicks: [],
    hits,
    nextHit: firstHitAfter(hits, t),
    lines: fight.lines.filter((e) => !e.name.startsWith("--")),
    route: mode === "watch" ? correctRoute(fight) : clickRoute(fight, []),
  };
}

/** Pause the clock or play it. Either way it no longer waits for Go: Go, after a stop at a new
    mechanic, plays it like any other play. */
export function pauseClock(s: FightState, paused: boolean): void {
  s.paused = paused;
  s.waitingForGo = false;
}

/* ---------- where the fight is ---------- */

/** When step j's attack hits for the last time: its due, or its later `lastHits` entry. */
export const stepEnd = (seg: FightSeg, j: number): number => seg.lastHits?.[j] ?? seg.due[j];
/** When a mechanic leaves the arena: SEG_STAYS seconds after its last step's last hit. */
export const segEnd = (seg: FightSeg): number => stepEnd(seg, seg.due.length - 1) + SEG_STAYS;

/** The mechanic of `segs` (in time order) on the arena at time t, or -1 between them. */
function onAt(segs: readonly FightSeg[], t: number): number {
  for (let i = segs.length - 1; i >= 0; i--) {
    const seg = segs[i];
    if (t >= seg.from) return t <= segEnd(seg) ? i : -1;
  }
  return -1;
}
/** The mechanic you play on the arena at time t (its place in Fight.segs), or -1 when none is. */
export const activeSeg = (f: Fight, t: number): number => onAt(f.segs, t);

/** Each fight's mechanics, built once: Fight.segs and Fight.crowd do not change. */
const mechanicLists = new WeakMap<Fight, readonly FightSeg[]>();
/** Every mechanic on the clock, in time order: the ones you play (Fight.segs) and the crowd
    mechanics you do not play (Fight.crowd). A crowd mechanic that runs at the same time as one you
    play is left out: the one you play stands for it (the OT's first Great Wall of Fire in M11S). */
export function mechanicsOf(f: Fight): readonly FightSeg[] {
  let list = mechanicLists.get(f);
  if (!list) {
    const apart = (f.crowd ?? []).filter((c) => !f.segs.some((seg) => c.from <= segEnd(seg) && seg.from <= segEnd(c)));
    list = [...f.segs, ...apart].sort((a, b) => a.from - b.from);
    mechanicLists.set(f, list);
  }
  return list;
}
/** The mechanic on the arena at time t, one you play or a crowd one, or null between mechanics. */
export function mechanicAt(f: Fight, t: number): FightSeg | null {
  const list = mechanicsOf(f);
  return list[onAt(list, t)] ?? null;
}
/** The crowd mechanic on the arena at time t, which you do not play, or null. */
export function crowdAt(f: Fight, t: number): FightSeg | null {
  const seg = mechanicAt(f, t);
  return seg && !f.segs.includes(seg) ? seg : null;
}
/** The mechanic after `seg`, one you play or a crowd one, or null after the last one. */
export function nextMechanic(f: Fight, seg: FightSeg): FightSeg | null {
  const list = mechanicsOf(f);
  return list[list.indexOf(seg) + 1] ?? null;
}
/** The first mechanic that starts after time t, one you play or a crowd one. */
export const upcoming = (f: Fight, t: number): FightSeg | undefined => mechanicsOf(f).find((x) => x.from > t);
/** The mechanic before the one at time t, one you play or a crowd one: during a mechanic, the one
    before it; between mechanics, the last one that started. */
export function previousMechanic(f: Fight, t: number): FightSeg | undefined {
  const list = mechanicsOf(f);
  const i = onAt(list, t);
  if (i >= 0) return list[i - 1];
  for (let j = list.length - 1; j >= 0; j--) if (list[j].from <= t) return list[j];
  return undefined;
}
/** The index of the first hit after time t, or hits.length when none is left. */
function firstHitAfter(hits: readonly Hit[], t: number): number {
  const i = hits.findIndex((h) => h.time > t);
  return i < 0 ? hits.length : i;
}

/** The moment step j of a mechanic can be answered, on the player: the first step once the
    mechanic is on the floor (for the weapons, once the boss has turned to the first one), a later
    step once the hit before it landed and the boss turned to the next weapon. Always before the
    step's hit. Used to go to a mechanic while paused. */
export function askTime(f: Fight, seg: FightSeg, j: number): number {
  const ready = j === 0 ? (seg.turn ? seg.turn.at + TURN_SHOW : seg.from) : stepEnd(seg, j - 1) + f.turnAfter + TURN_SHOW;
  return Math.max(seg.from, Math.min(seg.due[j] - ASK_BEFORE_HIT, ready));
}

/** When the boss lands on the weapon of step j, or undefined when step j is not a weapon he
    jumps to. The fight's jump times are for its last steps. */
export function jumpTime(seg: FightSeg, j: number): number | undefined {
  if (!seg.jumps) return undefined;
  const index = j - (seg.due.length - seg.jumps.length);
  return index >= 0 ? seg.jumps[index] : undefined;
}

/** The player: when it gives the correct move of step j. At its hit, or a look-ahead step
    LOOK_SHOW seconds before it, or the last step of an attack that hits several times at its
    first hit (FightSeg.firstHit). */
export function watchTime(seg: FightSeg, j: number): number {
  if (seg.scene.steps[j].lookAhead) return Math.max(seg.from, seg.due[j] - LOOK_SHOW);
  if (seg.firstHit != null && j === seg.due.length - 1) return seg.firstHit;
  return seg.due[j];
}

/** The player: where a click on step chip j goes. CAST_GO_LEAD seconds before its correct move,
    as for a cast coming up, but not before the step is asked, and never past its move, so you
    land on step j itself. */
export function stepGoTime(f: Fight, seg: FightSeg, j: number): number {
  const asked = Math.max(askTime(f, seg, j), j > 0 ? watchTime(seg, j - 1) : seg.from);
  const move = watchTime(seg, j);
  return Math.min(move - JUST_BEFORE, Math.max(asked, move - CAST_GO_LEAD));
}

/** The tell: when step j of a mechanic can be answered in the run. A weapon that waits for the
    boss's turn waits TELL_HOLD seconds more, so you see the arrow swing. */
export function askFrom(seg: FightSeg, j: number): number {
  const showAt = showOf(seg, j);
  return showAt > seg.from ? showAt + TELL_HOLD : showAt;
}

/** The result hold: in the run, after you answer a step that is not the last of its mechanic (n
    steps answered), its result shows for RESULT_SHOW seconds before the next question. */
export const showingResult = (s: FightState, seg: FightSeg, n: number): boolean =>
  s.mode === "run" && n > 0 && n < seg.due.length && s.time < s.answeredTime + RESULT_SHOW;

/** Look ahead: on the player, from the early answer of a look-ahead step until its due time,
    the answer holds the screen. Returns that step, or -1. */
export function lookHold(s: FightState, si: number): number {
  if (s.mode !== "watch" || si < 0) return -1;
  const seg = s.fight.segs[si];
  const j = s.results[si].length - 1;
  return j >= 0 && seg.scene.steps[j].lookAhead && s.time < seg.due[j] ? j : -1;
}

/** The countdown: the 3-2-1 before a mechanic in the run, in its last LEAD seconds, while no step
    is asked. Returns the number to show and the mechanic's name, or null. */
export function countdownOf(s: FightState): { n: number; name: string } | null {
  if (s.mode !== "run") return null;
  const si = activeSeg(s.fight, s.time);
  const seg = si >= 0 ? s.fight.segs[si] : null;
  if (seg && s.results[si].length < seg.due.length) return null;
  const upNext = upcoming(s.fight, s.time);
  const left = upNext ? upNext.from - s.time : 0;
  return upNext && left > 0 && left <= LEAD ? { n: Math.ceil(left), name: upNext.title } : null;
}

/* ---------- moving the clock ---------- */

/** Set the clock to `to` without showing the hits in between. */
function setClock(s: FightState, to: number): void {
  s.time = to;
  s.nextHit = firstHitAfter(s.hits, to);
}

/** Go to any moment on the player. Back: the answers to hits after that moment are forgotten.
    Forward: the next frames fill in the correct moves it jumped over. */
export function seek(s: FightState, to: number): void {
  const t = Math.max(0, Math.min(s.fight.end, to));
  if (t < s.time)
    s.fight.segs.forEach((seg, si) => {
      const res = s.results[si];
      // An answer goes when the time is before it: its hit, or on the player, when it gave it.
      const at = (j: number): number => (s.mode === "watch" ? watchTime(seg, j) : seg.due[j]);
      while (res.length && at(res.length - 1) > t) res.pop();
    });
  setClock(s, t);
}

/** What answering a step did: correct, incorrect or too slow, and, when it finished a mechanic in the
    run, the drill whose score it counts for. */
export interface Answered {
  kind: "correct" | "incorrect" | "slow";
  scored: { drill: string; allCorrect: boolean } | null;
}

/** Answer the next step of mechanic si: a click at p (in Watch, the correct route's spot), or, with
    p null, a step you were too slow for in the run. In the run, your marker runs to each spot you
    click. */
export function answerFightStep(s: FightState, si: number, p: Point | null, missed = false): Answered | null {
  const seg = s.fight.segs[si];
  const res = s.results[si];
  const step = seg.scene.steps[res.length];
  const result = step ? scoreClick(step, res, seg.quarterTurns, p, missed) : null;
  if (!result) return null;
  const { correct } = result;
  res.push({ ...result, missed });
  if (s.mode !== "run") return { kind: correct ? "correct" : "incorrect", scored: null };
  s.answeredTime = s.time;
  if (p) {
    s.clicks.push({ si, stepIndex: res.length - 1, time: s.time, spot: p });
    s.route = clickRoute(s.fight, s.clicks);
  }
  const scored = res.length === seg.due.length && seg.drills[0] ? { drill: seg.drills[0], allCorrect: res.every((x) => x.correct) } : null;
  return { kind: correct ? "correct" : missed ? "slow" : "incorrect", scored };
}

/** Can a click in the run answer now? Not while paused, not before the question shows (a weapon
    only once the boss turns to the first one), and not while the last result shows. */
export function segOpenToClick(s: FightState): number {
  if (s.mode !== "run" || s.paused) return -1;
  const si = activeSeg(s.fight, s.time);
  const seg = si >= 0 ? s.fight.segs[si] : null;
  const j = seg ? s.results[si].length : 0;
  if (!seg || j >= seg.due.length || s.time < askFrom(seg, j) || showingResult(s, seg, j)) return -1;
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
      to LEAD seconds before the next mechanic, and it ends after the last one. A crowd mechanic
      counts as a mechanic here: the run plays it, with nothing to answer.
    - Watch the correct moves answers each step at its hit (a look-ahead step LOOK_SHOW seconds
      early), with the spot the marker ran to. In the run, a step not answered by its hit is too
      slow.
    - "Stop at each new mechanic": in the run, when a mechanic appears, the clock waits for Go. */
export function tickFight(s: FightState, dt: number, speed: number): Tick {
  const f = s.fight;
  const out: Tick = { hits: [], answers: [], done: false };
  if (!s.paused) s.time += dt * (s.mode === "run" ? 1 : speed);
  if (s.mode === "run" && !s.paused) {
    const si = activeSeg(f, s.time);
    const seg = si >= 0 ? f.segs[si] : null;
    const last = seg ? seg.due[seg.due.length - 1] : 0;
    const done = seg != null && s.results[si].length >= seg.due.length;
    if (done && s.time < last - JUST_BEFORE) setClock(s, last - JUST_BEFORE);
    // A crowd mechanic plays out: you answer nothing in it, but you see that you do nothing.
    else if ((!seg && !crowdAt(f, s.time)) || (done && s.time >= last + RESULT_HOLD)) {
      const upNext = upcoming(f, s.time);
      if (!upNext) return { ...out, done: true };
      if (upNext.from - s.time > LEAD) setClock(s, upNext.from - LEAD);
    }
  }
  while (s.nextHit < s.hits.length && s.hits[s.nextHit].time <= s.time) out.hits.push(s.hits[s.nextHit++]);
  f.segs.forEach((seg, si) => {
    const j = s.results[si].length;
    if (j >= seg.due.length || s.time < seg.from) return;
    const at = s.mode === "watch" ? watchTime(seg, j) : seg.due[j];
    if (s.mode === "watch" && s.time >= at) {
      const a = answerFightStep(s, si, s.route.find((x) => x.si === si && x.stepIndex === j)?.spot ?? null);
      if (a) out.answers.push(a);
      return;
    }
    if (s.time < seg.due[j]) return;
    const a = answerFightStep(s, si, null, true);
    if (a) out.answers.push(a);
  });
  if (s.time >= f.end) return { ...out, done: true };
  if (s.pauseAtMechanics && !s.paused) {
    const si = activeSeg(f, s.time);
    if (si > s.pausedAtSeg && s.results[si].length === 0) {
      s.pausedAtSeg = si;
      s.paused = true;
      s.waitingForGo = true;
    }
  }
  return out;
}
