import { type RefObject, useEffect, useEffectEvent, useRef, useState } from "react";
import type { ShownHit } from "../components/fight/FightArena";
import {
  type Answered,
  activeSeg,
  type FightMode,
  type FightState,
  type FightView,
  newFightState,
  pauseClock,
  seek,
  tanksAt,
  tickFight,
  viewOf,
} from "../lib/fight";
import { CENTER } from "../lib/geometry";
import type { Speed } from "../stores/settings";
import type { Fight, Point } from "../types";
import { FightFrames } from "./useFightFrame";

export interface FightClockOptions {
  mode: FightMode;
  fight: Fight;
  /** Open paused at this moment (a shared link to the player). */
  startTime?: number;
  /** The run: stop at each new mechanic, so you can look first. */
  pauseAtMechanics?: boolean;
  /** The player's speed. */
  speed?: Speed;
  /** Each answer the clock gave on a frame: in the run, a step that went by with no click. */
  onAnswer?: (a: Answered) => void;
  /** Called when it pauses (with the moment) or plays (null): the player keeps it in its address. */
  onPause?: (t: number | null) => void;
  /** Called once, when the fight ends. */
  onDone: (s: FightState) => void;
}

/** A hit's name over the arena, with the mechanic it came in (`si`, -1 between mechanics), so
    it goes at the latest when another mechanic starts. */
// TS note: `A & { si: number }` is ShownHit with one more field.
export type ClockHit = ShownHit & { si: number };

export interface FightClock {
  /** The clock itself. It changes on every frame, outside React. */
  clockRef: RefObject<FightState>;
  /** The parts of the screen that move on every frame (the cast bar, your marker...). */
  frames: FightFrames;
  /** What the arena and the panel show. It changes only when its key changes. */
  view: FightView;
  /** The last hit, to show its name over the arena. */
  hit: ClockHit | null;
  /** Draw what changed, after a change to the clock outside a frame (a click, a seek). */
  refresh: () => void;
  /** Play or pause (Go, after a stop at a new mechanic). */
  togglePause: () => void;
  /** Go to a moment, paused or playing as it was. */
  seekTo: (t: number) => void;
  /** Pause, then go to a moment. */
  pauseAt: (t: number) => void;
  /** The same fight from the pull, paused or playing as it was. */
  restart: () => void;
}

/** The full fight on the fight clock: the clock, its frame loop, and play, pause and seek. The
    clock's rules live in src/lib/fight/; the run and the player each draw the screen around it.
    A new `fight` (new picks, another role) goes on at the same moment; give the screen a `key` to
    start a fight from the pull instead. */
export function useFightClock({
  mode,
  fight,
  startTime,
  pauseAtMechanics = false,
  speed = 1,
  onAnswer,
  onPause,
  onDone,
}: FightClockOptions): FightClock {
  /** A new clock for this screen's mode. */
  function newClock(next: Fight, paused: boolean): FightState {
    return newFightState(mode, next, { paused, pauseAtMechanics });
  }
  // TS note: the fight clock is a plain object that changes on every frame, outside React, so it
  // lives in a ref. The first draw makes it once (the function passed to useState runs once).
  const [first] = useState(() => {
    const s = newClock(fight, startTime !== undefined);
    if (startTime !== undefined) seek(s, startTime);
    return s;
  });
  const clockRef = useRef(first);
  /** The fight the clock runs, to see when the fight prop changes. */
  const built = useRef(fight);
  const [frames] = useState(() => new FightFrames());
  const [view, setView] = useState<FightView>(() => viewOf(first));
  // A hit's name fades by itself, and goes at the latest when another mechanic starts.
  const [hit, setHit] = useState<ClockHit | null>(null);
  const ended = useRef(false);

  function refresh(): void {
    const s = clockRef.current;
    const v = viewOf(s);
    setView((was) => (was.key === v.key ? was : v));
    frames.run(s);
  }

  // One frame of the clock per animation frame.
  const onFrame = useEffectEvent((dt: number) => {
    if (ended.current) return;
    const s = clockRef.current;
    const was = s.t;
    const tick = tickFight(s, dt, speed);
    // Paused, nothing moves, so the frame is skipped, unless a part of the screen asked for one
    // (frames.dirty). A seek, an answer or a click draws at once (refresh), so it needs no frame.
    const still = s.paused && s.t === was && tick.hits.length === 0 && tick.answers.length === 0 && !tick.done;
    if (still && !frames.dirty) return;
    const last = tick.hits.at(-1);
    if (last) {
      const v = viewOf(s);
      const at: Point = v.boss ? [v.boss.x, v.boss.y] : CENTER;
      // The clock moves on before React runs the updater, so the tanks are read now.
      const tanks = tanksAt(s);
      const si = activeSeg(s.fight, s.t);
      setHit((was) => ({ n: (was?.n ?? 0) + 1, hit: last, at, tanks, si }));
    }
    for (const a of tick.answers) onAnswer?.(a);
    if (tick.done) {
      ended.current = true;
      onDone(s);
      return;
    }
    refresh();
  });
  // The frame loop runs outside React, like a game loop. A long gap (a hidden tab) does not jump
  // the fight: a frame moves the clock at most a quarter of a second.
  useEffect(() => {
    let last = performance.now();
    let id = requestAnimationFrame(function loop(now: number) {
      onFrame(Math.max(0, Math.min(0.25, (now - last) / 1000)));
      last = now;
      id = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(id);
  }, []);

  // A new fight (new picks, another role) is built again at the same moment, paused or playing.
  // The clock is outside React, so an effect keeps it in step with the fight prop.
  const rebuild = useEffectEvent((next: Fight) => {
    if (built.current === next) return;
    built.current = next;
    const was = clockRef.current;
    const s = newClock(next, was.paused);
    seek(s, was.t);
    clockRef.current = s;
    refresh();
  });
  useEffect(() => rebuild(fight), [fight]);

  function togglePause(): void {
    const s = clockRef.current;
    pauseClock(s, !s.paused);
    onPause?.(s.paused ? s.t : null);
    refresh();
  }
  function seekTo(t: number): void {
    const s = clockRef.current;
    seek(s, t);
    if (s.paused) onPause?.(s.t);
    refresh();
  }
  function pauseAt(t: number): void {
    pauseClock(clockRef.current, true);
    seekTo(t);
  }
  function restart(): void {
    clockRef.current = newClock(fight, clockRef.current.paused);
    onPause?.(clockRef.current.paused ? 0 : null);
    refresh();
  }

  return { clockRef, frames, view, hit, refresh, togglePause, seekTo, pauseAt, restart };
}
