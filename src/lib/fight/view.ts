// What the arena shows at the fight clock's time.

import type { Boss, Fight, Overlay, RockChange, Scene, StepResult, Zone } from "../../types";
import { rotOverlay } from "../geometry";
import { bossAfter, facingNext, jumpsNext } from "../scene";
import { askedZone } from "../scoring";
import { activeSeg, type FightState, jumpAt, lookHold } from "./clock";
import { GREEN_FOR, RESULT_SHOW } from "./times";

/** Between mechanics the arena is empty. While the fight splits it (`Fight.platforms`), it is
    two platforms until it joins again. */
const IDLE: Scene = { setup: [], rule: [], steps: [], overlays: [], boss: { x: 50, y: 50, f: null } };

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
  quarterTurns: number;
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
  waitingForGo: boolean;
}

/** What the arena and the panel show at the fight state's time (see FightView). */
export function viewOf(s: FightState): FightView {
  const f = s.fight;
  const si = activeSeg(f, s.t);
  const seg = si >= 0 ? f.segs[si] : null;
  const res = seg ? s.results[si] : [];
  const turned = Boolean(seg?.turn && s.t >= seg.turn.at);
  const stay = seg ? null : bossBetween(f, s.t);
  const plat = f.platforms;
  const inSplit = Boolean(plat && s.t >= plat.split[0] && s.t < plat.split[1]);
  const where = seg ? String(si) : stay ? `stay${stay.si}` : inSplit ? "split" : "idle";
  // On the player, the green answer shows for GREEN_FOR seconds after its hit. In the run, it
  // shows with its result for RESULT_SHOW seconds; at the end of a mechanic it stays.
  const lastHit = seg && res.length ? seg.due[res.length - 1] : Number.NEGATIVE_INFINITY;
  const showAnswer =
    res.length > 0 &&
    (s.mode === "watch" ? s.t - lastHit < GREEN_FOR : res.length >= (seg?.due.length ?? 0) || s.t < s.answeredAt + RESULT_SHOW);
  // After a weapon hits, he turns to face the next one, then lands on it at its jump time.
  const facing = res.length > 0 && s.t >= lastHit + f.turnAfter;
  const landAt = seg ? jumpAt(seg, res.length) : undefined;
  const jumped = Boolean(seg && landAt !== undefined && s.t >= landAt && jumpsNext(seg.scene, res.length));
  // A puddle goes off its life in seconds after it drops.
  const wentOff = res.map((r, i) => {
    const puddle = seg?.scene.steps[i].drop;
    return Boolean(seg && r.drop && puddle && s.t >= seg.due[i] + puddle.life);
  });
  const gone = wentOff.filter(Boolean).length;
  // A scene that splits the arena at one of its hits (splitAfter) is whole until that hit, on
  // the clock, whether or not you have answered that step yet.
  const splitAfter = seg?.scene.platforms?.splitAfter;
  const splitAt = seg && splitAfter !== undefined ? seg.due[splitAfter] : undefined;
  let sc: Scene = seg
    ? splitAt === undefined
      ? seg.scene
      : { ...seg.scene, platforms: s.t >= splitAt ? { ...seg.scene.platforms, splitAfter: undefined } : undefined }
    : inSplit
      ? { ...IDLE, platforms: {} }
      : IDLE;
  // A platform that is gone (`Fight.platforms.gone`) until the arena joins again.
  const lost = plat?.gone && s.t >= plat.gone.from && s.t < plat.split[1] ? plat.gone.side : undefined;
  if (lost && sc.platforms) sc = { ...sc, platforms: { ...sc.platforms, gone: { side: lost, after: -1 } } };
  // The attacks that join the arena again (`Fight.platforms.join`).
  const join = plat?.join && s.t >= plat.join.from && s.t < plat.split[1] ? plat.join : undefined;
  const joining = join !== undefined;
  if (join) sc = { ...sc, overlays: [...sc.overlays, ...join.overlays] };
  // The rocks that changed on the clock by now (Fight.rocks), and what goes off with them.
  const rocks = s.fight.rocks ? rocksAt(s.fight.rocks, s.t) : null;
  if (rocks) sc = { ...sc, overlays: [...sc.overlays, ...rocks.pieces] };
  const quarterTurns = seg ? seg.quarterTurns : 0;
  let boss: Boss | null = stay
    ? stay.boss
    : sc.bossAt
      ? sc.bossAt(res.length + (jumped ? 1 : 0))
      : sc.boss
        ? rotOverlay(sc.boss, quarterTurns)
        : null;
  // In the middle, before his cast, he faces no weapon. When the cast starts he turns to the first one.
  if (boss && seg?.turn && boss.x === 50 && boss.y === 50) boss = { ...boss, f: turned ? seg.turn.f : null };
  // Once he has landed, he faces the way he jumped.
  if (boss && facing && !jumped) boss = facingNext(sc, res.length, boss);
  // The marker's next spot, in blue on the player, once the answers before it are in.
  const target = s.mode === "watch" ? targetZone(s) : null;
  // The weapons that have spawned, when the mechanic spawns them on the clock.
  const spawned = seg?.spawns ? seg.spawns.filter((at) => s.t >= at).length : undefined;
  const key = [
    where,
    sc.platforms !== undefined,
    res.length,
    turned,
    facing,
    jumped,
    showAnswer,
    s.paused,
    s.waitingForGo,
    gone,
    target ? "t" : "",
    spawned,
    joining,
    lost,
    rocks?.key,
  ].join(":");
  return {
    key,
    si,
    scene: sc,
    quarterTurns,
    results: [...res],
    showAnswer,
    boss,
    wentOff,
    target,
    spawned,
    paused: s.paused,
    waitingForGo: s.waitingForGo,
  };
}

/** The correct area of the marker's next spot, when the answers before it are in. */
function targetZone(s: FightState): Zone | null {
  const moves = s.route.filter((x) => !x.lookAhead);
  const target = moves.find((x) => x.hitAt > s.t && x.showAt <= s.t);
  if (!target || lookHold(s, target.si) >= 0) return null;
  const seg = s.fight.segs[target.si];
  const res = s.results[target.si];
  if (res.length !== target.j) return null;
  return askedZone(seg.scene.steps[target.j], res, seg.quarterTurns) ?? null;
}

/** Whether the mechanic's tethers have resolved at the fight clock's time: from its segment's
    `tethers.until`, or else the hit of its step `tethersResolve`, on, until the next mechanic. */
export function tethersResolved(s: FightState): boolean {
  const si = activeSeg(s.fight, s.t);
  const seg = si >= 0 ? s.fight.segs[si] : null;
  if (seg?.tethers) return s.t >= seg.tethers.until;
  const j = seg?.scene.tethersResolve;
  return seg != null && j != null && s.t >= seg.due[j];
}

/** Whether the tethers a player takes (Scene.takeTethers) show at the fight clock's time: from
    its segment's `tethers.from`, or else from when their step is asked, until they resolve. */
export function takeTethersShown(s: FightState): boolean {
  const si = activeSeg(s.fight, s.t);
  const seg = si >= 0 ? s.fight.segs[si] : null;
  const takes = seg?.scene.takeTethers;
  if (!seg || !takes || tethersResolved(s)) return false;
  return seg.tethers ? s.t >= seg.tethers.from : s.results[si].length >= (takes.from ?? 0);
}

/** The rocks that have changed on the clock by time t (Fight.rocks), each as its last change left
    it, and what goes off with a change, for GREEN_FOR seconds from it (the app's choice: as long as
    an answer's green shows). `key` changes when they do. */
export function rocksAt(changes: readonly RockChange[], t: number): { pieces: Overlay[]; key: string } {
  const past = changes.filter((c) => c.at <= t);
  const now = past.filter((c) => t < c.at + GREEN_FOR);
  const last = new Map(past.map((c) => [String(c.rock), c]));
  return {
    pieces: [
      ...[...last.values()].map(
        (c): Overlay =>
          c.state === "whole" ? { t: "rock", x: c.rock[0], y: c.rock[1] } : { t: "rock", x: c.rock[0], y: c.rock[1], state: c.state },
      ),
      ...now.flatMap((c) => c.overlays ?? []),
    ],
    key: `${past.length}/${now.length}`,
  };
}
