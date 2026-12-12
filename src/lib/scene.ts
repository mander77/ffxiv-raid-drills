// How the boss moves between the steps of a scene, for every fight: Practice and the full fight
// both use these.
import type { Boss, Fight, Scene } from "../types";
import { LANDED_FOR } from "./fight/times";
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

/** The boss in the middle of the arena, facing no way. */
const MIDDLE: Boss = { x: 50, y: 50, f: null };

/** Where the boss faces in the middle when he faces the tanks: north. The rest formation puts the
    tanks in front of him, north of him when he faces no way (restSpot), and he turns to them as
    soon as he can move (the owner, 2026-12-10). */
export const FACING_TANKS = 0;
/** Where the boss faces as he lands in the middle after a jump (cactbot's "--middle--"): south,
    until he turns to the tanks (the owner, 2026-12-10). */
export const LANDED_FACING = 180;

/** The way the boss faces in the middle at fight time t, when the mechanic on the clock gives him
    no facing: south for LANDED_FOR seconds after he jumps back to the middle, then to the tanks.
    Before the first mechanic he faces the tanks too. */
export function middleFacing(f: Fight, t: number): number {
  const landed = f.lines.find((e) => e.name === "--middle--" && e.time <= t && t < e.time + LANDED_FOR);
  return landed ? LANDED_FACING : FACING_TANKS;
}

/** Where the boss stands between mechanics at fight time t, and since when (`since`): where the
    last mechanic that ended by t (its last hit) left him, until cactbot's next "--middle--" line
    sends him back to the middle (after Assault Evolved, he stays on the third weapon). `si` is
    that mechanic, or -1 before the first one ends. While a mechanic runs, it is where the one
    before it left him. In the middle he faces no way. */
export function bossAfter(f: Fight, t: number): { si: number; boss: Boss; since: number } {
  const endOf = (si: number): number => f.segs[si].due[f.segs[si].due.length - 1];
  let si = f.segs.length - 1;
  while (si >= 0 && endOf(si) > t) si--;
  if (si < 0) return { si, boss: MIDDLE, since: Number.NEGATIVE_INFINITY };
  const seg = f.segs[si];
  const end = endOf(si);
  const middle = f.lines.find((e) => e.name === "--middle--" && e.time > end && e.time <= t);
  if (middle) return { si, boss: MIDDLE, since: middle.time };
  const sc = seg.scene;
  const boss = sc.bossByStep ? sc.bossByStep(seg.due.length) : sc.boss ? rotOverlay(sc.boss, seg.quarterTurns) : MIDDLE;
  // In the middle the arena draws him facing no way, as before the first mechanic.
  return { si, boss: boss.x === CENTER[0] && boss.y === CENTER[1] ? MIDDLE : boss, since: end };
}
