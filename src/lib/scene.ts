// How the boss moves between the steps of a scene, for every fight: Practice and the full fight
// both use these.
import type { Boss, Fight, FightSeg, Scene } from "../types";
import { CENTER, rotOverlay } from "./geometry";

/** True when the boss jumps once `n` steps of the scene are done: his next place is elsewhere. */
export function jumpsNext(sc: Scene, n: number): boolean {
  const now = sc.bossByStep?.(n),
    next = sc.bossByStep?.(n + 1);
  return Boolean(now && next && (next.x !== now.x || next.y !== now.y));
}

/** The boss before a jump: he turns to face the place he jumps to next. `n` steps of the scene
    are done. He stays as he is when no jump comes next. */
export function facingNext(sc: Scene, n: number, boss: Boss): Boss {
  const next = sc.bossByStep?.(n + 1);
  return next && next.f != null && (next.x !== boss.x || next.y !== boss.y) ? { ...boss, f: next.f } : boss;
}

/** Where the boss faces before any mechanic gives him a facing: the tanks, north, where the rest
    formation puts them (the owner, 2026-12-14). */
export const FACING_TANKS = 0;

/** Where a mechanic leaves the boss once its last step has hit. In the middle, a mechanic that
    turns him as its cast starts (FightSeg.turn) leaves him facing that way. */
function bossAtEnd(seg: FightSeg): Boss | null {
  const sc = seg.scene;
  const boss = sc.bossByStep ? sc.bossByStep(seg.due.length) : sc.boss ? rotOverlay(sc.boss, seg.quarterTurns) : null;
  return boss && seg.turn && boss.x === CENTER[0] && boss.y === CENTER[1] ? { ...boss, f: seg.turn.f } : boss;
}

/** The way the boss faces at fight time t when the mechanic on the clock gives him none: the
    way the last mechanic that ended by t (its last hit) left him facing, a crowd mechanic too
    unless `withCrowd` is false. He keeps it when he jumps back to the middle. Before any mechanic
    gives him one, he faces the tanks. */
export function facingAt(f: Fight, t: number, withCrowd = true): number {
  let last = FACING_TANKS;
  for (const given of facingsOf(f)) {
    if (given.end > t) break;
    if (withCrowd || !given.crowd) last = given.f;
  }
  return last;
}

/** A facing a mechanic leaves the boss with, from its last hit (`end`). */
interface GivenFacing {
  f: number;
  end: number;
  /** Given by a crowd mechanic (Fight.crowd). */
  crowd: boolean;
}

/** Each fight's facings in time order, built once: the clock asks on every frame. */
const FACINGS = new WeakMap<Fight, GivenFacing[]>();

/** The facings the fight's mechanics leave the boss with, a crowd mechanic too, in time order. */
function facingsOf(f: Fight): GivenFacing[] {
  let facings = FACINGS.get(f);
  if (!facings) {
    facings = [];
    const segs = [...f.segs.map((seg) => ({ seg, crowd: false })), ...(f.crowd ?? []).map((seg) => ({ seg, crowd: true }))];
    for (const { seg, crowd } of segs) {
      const facing = bossAtEnd(seg)?.f;
      if (facing != null) facings.push({ f: facing, end: seg.due[seg.due.length - 1], crowd });
    }
    facings.sort((x, y) => x.end - y.end);
    FACINGS.set(f, facings);
  }
  return facings;
}

/** Where the boss stands between mechanics at fight time t, and since when (`since`): where the
    last mechanic that ended by t (its last hit) left him, until cactbot's next "--middle--" line
    sends him back to the middle (after Assault Evolved, he stays on the third weapon). `si` is
    that mechanic, or -1 before the first one ends. While a mechanic runs, it is where the one
    before it left him. In the middle the rest formation faces the way the last mechanic you play
    left him (facingAt): a crowd mechanic that turns him moves nobody, as its players wait on its
    spots until the next mechanic. */
export function bossAfter(f: Fight, t: number): { si: number; boss: Boss; since: number } {
  const endOf = (si: number): number => f.segs[si].due[f.segs[si].due.length - 1];
  const middle = (since: number): { boss: Boss; since: number } => ({
    boss: { x: CENTER[0], y: CENTER[1], f: facingAt(f, t, false) },
    since,
  });
  let si = f.segs.length - 1;
  while (si >= 0 && endOf(si) > t) si--;
  if (si < 0) return { si, ...middle(Number.NEGATIVE_INFINITY) };
  const end = endOf(si);
  const jump = f.lines.find((e) => e.name === "--middle--" && e.time > end && e.time <= t);
  if (jump) return { si, ...middle(jump.time) };
  const boss = bossAtEnd(f.segs[si]);
  return boss && (boss.x !== CENTER[0] || boss.y !== CENTER[1]) ? { si, boss, since: end } : { si, ...middle(end) };
}
