/** How an arena picture frames its floor: moved `x` and `y` arena units, drawn `s` times its
    size. The square arena is not moved; the Arena Split frames your platform or the whole split. */
export interface SplitFrame {
  x: number;
  y: number;
  s: number;
}

/** The square arena: not moved, at its own size. */
export const SQUARE_FRAME: SplitFrame = { x: 0, y: 0, s: 1 };

export const sameFrame = (a: SplitFrame, b: SplitFrame): boolean => a.x === b.x && a.y === b.y && a.s === b.s;

/** A frame as a CSS transform. Every frame lists the same functions, so the browser can slide
    from one to the other. */
export const frameTransform = ({ x, y, s }: SplitFrame): string => `translate(${x}px, ${y}px) scale(${s})`;

/** How long the arena takes to move to a new frame on the fight clock, in seconds of fight time:
    into the Arena Split, from one framing to the next, and back out when the platforms join.
    The app's choice, not a fight time: long enough to follow where the picture goes, short
    enough that your platform is framed before the first Arena Split question. */
export const SPLIT_EASE = 0.75;

/** A jump of the fight clock larger than this, in seconds, between two frames is a seek, not
    the clock running, even at 2x on a slow frame. The app's choice. */
export const SEEK_GAP = 0.5;

/** Slow at the start and the end, fast in the middle (a cubic ease-in-out), for p from 0 to 1. */
const easeInOut = (p: number): number => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2);

/** The frame `p` of the way from `a` to `b` (p from 0 to 1, eased). */
export function frameBetween(a: SplitFrame, b: SplitFrame, p: number): SplitFrame {
  const e = easeInOut(Math.min(1, Math.max(0, p)));
  const mix = (u: number, v: number): number => Math.round((u + (v - u) * e) * 100) / 100;
  return { x: mix(a.x, b.x), y: mix(a.y, b.y), s: mix(a.s, b.s) };
}

/** Moves an arena picture to a new frame over SPLIT_EASE seconds of the fight clock, so it pauses
    with the clock and runs faster at 2x. It lands on the new frame at once when the clock jumps
    (a seek), when the clock stands still (paused), on its first frame (an address with a time),
    and when the player asks for less motion. The fight screen keeps one for the whole fight, so
    it keeps easing when a new mechanic draws a new arena. */
export class SplitEase {
  private from: SplitFrame = SQUARE_FRAME;
  private to: SplitFrame | null = null;
  /** When the move started, on the fight clock. */
  private start = 0;
  /** The fight clock at the last frame. */
  private last = 0;

  // TS note: `get` makes a getter: `ease.shown` reads like a field but runs the code, like a C#
  // read-only property.
  /** The frame shown at the last frame, or null before the first. */
  get shown(): SplitFrame | null {
    return this.to && frameBetween(this.from, this.to, (this.last - this.start) / SPLIT_EASE);
  }

  /** The frame to show at fight time `t`, moving toward `target`. */
  at(target: SplitFrame, t: number, lessMotion: boolean): SplitFrame {
    const step = t - this.last;
    const seek = step < 0 || step > SEEK_GAP;
    const was = this.shown;
    const changed = this.to === null || !sameFrame(target, this.to);
    // Paused (the clock stands still), a move holds where it is; a new frame lands at once.
    if (!was || lessMotion || seek || (changed && step === 0)) {
      // Land: no move from where the picture was.
      this.from = target;
      this.to = target;
    } else if (changed) {
      // A new frame: move there from where the picture is now.
      this.from = was;
      this.to = target;
      this.start = this.last;
    }
    this.last = t;
    return this.shown ?? target;
  }
}
