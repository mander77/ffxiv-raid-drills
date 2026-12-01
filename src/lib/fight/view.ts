// What the arena shows at the fight clock's time.

import { rotOverlay } from "../../geometry";
import type { Boss, Fight, Scene, StepResult, Zone } from "../../types";
import { bossAfter, facingNext, jumpsNext } from "../scene";
import { askedZone } from "../scoring";
import { activeSeg, type FightState, jumpAt, lookHold } from "./clock";
import { GREEN_FOR, RESULT_SHOW } from "./times";

/** Between mechanics the arena is empty, but it is two platforms from Flatliner until the Crown
    of Arcadia that joins them again. */
const IDLE: Scene = { setup: [], rule: [], steps: [], overlays: [], boss: { x: 50, y: 50, f: null } };
const IDLE_SPLIT: Scene = { ...IDLE, split: true };

/** Between mechanics the boss stays where the last mechanic left him (bossAfter). Null when he is
    in the middle. */
function bossBetween(f: Fight, t: number): { si: number; boss: Boss } | null {
  const b = bossAfter(f, t);
  return b.si >= 0 && (b.boss.x !== 50 || b.boss.y !== 50) ? b : null;
}

/** What the arena and the panel show at this moment. It changes only now and then, so the screen
    draws again only when `key` changes. */
export interface FightView {
  key: string;
  /** The mechanic on the arena, or -1. */
  si: number;
  scene: Scene;
  k: number;
  results: StepResult[];
  /** Show the last answer on the floor. */
  showAnswer: boolean;
  boss: Boss | null;
  /** For each answer, whether its puddle has gone off. */
  wentOff: boolean[];
  /** The correct area of the marker's next spot (watch), in blue. */
  target: Zone | null;
  /** How many weapons have spawned, for a mechanic that spawns them on the clock (FightSeg.spawns). */
  spawned?: number;
  paused: boolean;
  look: boolean;
}

/** What the arena and the panel show at the fight state's time (see FightView). */
export function viewOf(s: FightState): FightView {
  const f = s.fight;
  const si = activeSeg(f, s.t);
  const g = si >= 0 ? f.segs[si] : null;
  const res = g ? s.results[si] : [];
  const turned = Boolean(g?.turn && s.t >= g.turn.at);
  const stay = g ? null : bossBetween(f, s.t);
  const inSplit = s.t >= f.split[0] && s.t < f.split[1];
  const where = g ? String(si) : stay ? `stay${stay.si}` : inSplit ? "split" : "idle";
  // On the player, the green answer shows for GREEN_FOR seconds after its hit. In the run, it
  // shows with its result for RESULT_SHOW seconds; at the end of a mechanic it stays.
  const lastHit = g && res.length ? g.due[res.length - 1] : Number.NEGATIVE_INFINITY;
  const showAnswer =
    res.length > 0 &&
    (s.mode === "watch" ? s.t - lastHit < GREEN_FOR : res.length >= (g?.due.length ?? 0) || s.t < s.answeredAt + RESULT_SHOW);
  // After a weapon hits, he turns to face the next one, then lands on it at its jump time.
  const facing = res.length > 0 && s.t >= lastHit + f.turnAfter;
  const landAt = g ? jumpAt(g, res.length) : undefined;
  const jumped = Boolean(g && landAt !== undefined && s.t >= landAt && jumpsNext(g.scene, res.length));
  // A puddle goes off its life in seconds after it drops.
  const wentOff = res.map((r, i) => {
    const puddle = g?.scene.steps[i].drop;
    return Boolean(g && r.drop && puddle && s.t >= g.due[i] + puddle.life);
  });
  const gone = wentOff.filter(Boolean).length;
  // A scene that splits the arena at one of its hits (splitAfter) is whole until that hit, on
  // the clock, whether or not you have answered that step yet.
  const splitAt = g?.scene.splitAfter === undefined ? undefined : g.due[g.scene.splitAfter];
  let sc: Scene = g
    ? splitAt === undefined
      ? g.scene
      : { ...g.scene, split: s.t >= splitAt, splitAfter: undefined }
    : inSplit
      ? IDLE_SPLIT
      : IDLE;
  // A platform that is gone (Arcadion Avalanche throws it) until the arena joins again.
  const lost = f.gone && s.t >= f.gone.from && s.t < f.split[1] ? f.gone.side : undefined;
  if (lost) sc = { ...sc, gone: { side: lost, after: -1 } };
  // Crown of Arcadia's strips, as the arena joins again.
  const joining = Boolean(f.join && s.t >= f.join.from && s.t < f.split[1]);
  if (joining && f.join) sc = { ...sc, overlays: [...sc.overlays, ...f.join.overlays] };
  const k = g ? g.k : 0;
  let boss: Boss | null = stay ? stay.boss : sc.bossAt ? sc.bossAt(res.length + (jumped ? 1 : 0)) : sc.boss ? rotOverlay(sc.boss, k) : null;
  // In the middle, before his cast, he faces no weapon. When the cast starts he turns to the first one.
  if (boss && g?.turn && boss.x === 50 && boss.y === 50) boss = { ...boss, f: turned ? g.turn.f : null };
  // Once he has landed, he faces the way he jumped.
  if (boss && facing && !jumped) boss = facingNext(sc, res.length, boss);
  // The marker's next spot, in blue on the player, once the answers before it are in.
  const target = s.mode === "watch" ? targetZone(s) : null;
  // The weapons that have spawned, when the mechanic spawns them on the clock.
  const spawned = g?.spawns ? g.spawns.filter((at) => s.t >= at).length : undefined;
  const key = [
    where,
    sc.split ?? false,
    res.length,
    turned,
    facing,
    jumped,
    showAnswer,
    s.paused,
    s.look,
    gone,
    target ? "t" : "",
    spawned,
    joining,
    lost,
  ].join(":");
  return { key, si, scene: sc, k, results: [...res], showAnswer, boss, wentOff, target, spawned, paused: s.paused, look: s.look };
}

/** The correct area of the marker's next spot, when the answers before it are in. */
function targetZone(s: FightState): Zone | null {
  const moves = s.route.filter((x) => !x.lookAhead);
  const target = moves.find((x) => x.hit > s.t && x.show <= s.t);
  if (!target || lookHold(s, target.si) >= 0) return null;
  const g = s.fight.segs[target.si];
  const res = s.results[target.si];
  if (res.length !== target.j) return null;
  return askedZone(g.scene.steps[target.j], res, g.k) ?? null;
}
