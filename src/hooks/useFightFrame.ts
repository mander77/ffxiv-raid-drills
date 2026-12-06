import { createContext, useCallback, useContext, useEffect, useEffectEvent, useLayoutEffect } from "react";
import type { FightState } from "../lib/fight";

/** A function that runs on every frame of the fight clock. */
export type FrameFn = (s: FightState) => void;

/** The functions that run on the frames of the fight clock. The fight screen owns them and its
    frame loop; each part of the screen that moves (the cast bar, the timeline, your marker) adds
    its function with useFightFrame. While the clock stands still (paused, nothing sought or
    clicked), nothing on the screen moves, so the loop skips the frame unless something asked for
    one (`dirty`): a part that just drew new elements, or a box that changed size. */
// TS note: a class works like a C# class. `private` fields are checked by the compiler only.
export class FightFrames {
  private fns = new Set<FrameFn>();
  /** True when the next frame must run, even with the clock standing still. */
  dirty = true;

  /** Run fn on every frame that runs. Returns the function that stops it. */
  add(fn: FrameFn): () => void {
    this.fns.add(fn);
    this.dirty = true;
    return () => {
      this.fns.delete(fn);
    };
  }

  /** Ask for the next frame to run, for a change the clock does not see. */
  invalidate(): void {
    this.dirty = true;
  }

  /** Run every function at this moment of the clock. */
  run(s: FightState): void {
    this.dirty = false;
    for (const f of this.fns) f(s);
  }
}

/** The fight screen's FightFrames, for useFightFrame in the parts below it. */
export const FightFrameContext = createContext<FightFrames | null>(null);

/** Run fn on every frame of the fight clock. fn moves its own elements through refs, so the
    clock moves without drawing React components again 60 times a second. A part that must change
    what it draws calls a state setter in fn, which draws again only when the value changes.
    Returns `invalidate`, to ask for a frame when something the clock does not see changed (a
    box's size). */
export function useFightFrame(fn: FrameFn): () => void {
  const frames = useContext(FightFrameContext);
  // TS note: useEffectEvent gives a function that always calls the latest fn, so the set gets one
  // entry per component, added once.
  const onFrame = useEffectEvent(fn);
  useEffect(() => frames?.add((s) => onFrame(s)), [frames]);
  // Each time this part draws, its new elements (a cast that came into view, a tether) have not
  // been moved yet: ask for a frame, so they move to their place even with the clock paused.
  useLayoutEffect(() => {
    frames?.invalidate();
  });
  return useCallback(() => frames?.invalidate(), [frames]);
}
