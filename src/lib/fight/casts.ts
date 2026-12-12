// The casts coming up: the line of casts that moves with the fight clock.

import type { Category } from "../../types";
import type { FightState } from "./clock";
import { CASTS_AHEAD, CASTS_PAST } from "./times";

/** One cast in the list of casts coming up. */
export interface CastMark {
  /** Its place in s.lines, which stays the same while it is in view. */
  i: number;
  name: string;
  /** When it goes off, in fight seconds. */
  time: number;
  cats: Category[];
  raidwide: boolean;
  /** The boss's own cast, which starts a mechanic, rather than a hit. */
  cast: boolean;
  /** Seconds to go; below 0 once it happened. */
  left: number;
}

/** The casts in view: from `past` seconds ago (CASTS_PAST unless you say) to CASTS_AHEAD seconds
    ahead, in time order. The lines are in time order, so it looks only at the lines in view: it
    finds the first one by halves, and stops after the last. It runs on every frame. */
export function castsAhead(s: FightState, past = CASTS_PAST): CastMark[] {
  const lines = s.lines;
  // The first line not more than `past` seconds ago.
  let lo = 0,
    hi = lines.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (lines[mid].time - s.time < -past) lo = mid + 1;
    else hi = mid;
  }
  const out: CastMark[] = [];
  for (let i = lo; i < lines.length; i++) {
    const e = lines[i];
    const left = e.time - s.time;
    if (left > CASTS_AHEAD) break;
    out.push({ i, name: e.name, time: e.time, cats: e.cats, raidwide: Boolean(e.raidwide), cast: Boolean(e.cast), left });
  }
  return out;
}

/** The hits among `marks` that went off since the last frame, when the clock was at `was`: those
    whose time came after `was` and by now. None when the clock jumped (a seek, or more than a
    second since the last frame), so only a playing fight shows them go off. */
export function hitsGoneOff(marks: readonly CastMark[], was: number, t: number): CastMark[] {
  if (t <= was || t - was > 1) return [];
  return marks.filter((m) => !m.cast && m.left <= 0 && m.left > was - t);
}

/** Where each cast sits in a list `height` pixels tall, from its top: the now line is at `nowY`,
    and CASTS_AHEAD seconds away is the bottom, so the gaps show the time between casts. Casts to
    come that come close are pushed down to stay `rowH` apart, so their names never overlap. A cast
    that went off keeps its room and gives it up as it fades (`castFade`, over `past` seconds), so
    no cast jumps: the next one does not land on it as it crosses the now line, and slides into its
    own place by the time it is gone. */
export function castPositions(marks: readonly CastMark[], height: number, nowY: number, rowH: number, past = CASTS_PAST): number[] {
  const perSecond = (height - nowY) / CASTS_AHEAD;
  let prev = Number.NEGATIVE_INFINITY;
  let room = rowH;
  return marks.map((m) => {
    const at = nowY + m.left * perSecond;
    const y = Math.max(at, prev + room);
    prev = y;
    room = rowH * castFade(m.left, past);
    return y;
  });
}

/** How much of a cast still shows: 1 until it goes off, then down to 0 `past` seconds after. */
export const castFade = (left: number, past = CASTS_PAST): number => (left < 0 ? Math.max(0, 1 + left / past) : 1);
