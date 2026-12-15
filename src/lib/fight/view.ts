// What the arena shows at the fight clock's time.

import type { Boss, Fight, FightSeg, Hit, Point, Scene, StepResult, TankSpots, Zone } from "../../types";
import { CENTER, rotOverlay } from "../geometry";
import { clockRocksAt } from "../rocks";
import { nextStop } from "../route";
import { bossAfter, facingAt, facingNext, jumpsNext } from "../scene";
import { askedZone } from "../scoring";
import { activeSeg, type FightState, jumpTime, lookHold } from "./clock";
import { GREEN_FOR, RESULT_SHOW, SEG_STAYS } from "./times";

/** Between mechanics the arena is empty. While the fight splits it (`Fight.platforms`), it is
    two platforms until it joins again. */
const IDLE: Scene = { setup: [], rule: [], steps: [], overlays: [], boss: { x: 50, y: 50, f: null } };

/** Between mechanics the boss stays where the last mechanic left him (bossAfter). Null when he is
    in the middle. */
function bossBetween(f: Fight, t: number): { si: number; boss: Boss } | null {
  const b = bossAfter(f, t);
  return b.si >= 0 && (b.boss.x !== 50 || b.boss.y !== 50) ? b : null;
}

/** A hit to show over the arena: `n` counts the hits, so each one draws (and animates) anew. */
export interface ShownHit {
  n: number;
  hit: Hit;
  /** Where the boss stood, for a tank buster. */
  at: Point;
  /** Where the tanks stood, for a tank buster. */
  tanks: TankSpots;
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
  showLast: boolean;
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
  const si = activeSeg(s.fight, s.time);
  const seg = si >= 0 ? s.fight.segs[si] : null;
  const res = seg ? s.results[si] : [];
  // On the player, the green answer shows for GREEN_FOR seconds after its hit. In the run, it
  // shows with its result for RESULT_SHOW seconds; at the end of a mechanic it stays.
  const lastHit = seg && res.length ? seg.due[res.length - 1] : Number.NEGATIVE_INFINITY;
  const showLast =
    res.length > 0 &&
    (s.mode === "watch" ? s.time - lastHit < GREEN_FOR : res.length >= (seg?.due.length ?? 0) || s.time < s.answeredTime + RESULT_SHOW);
  // A puddle goes off its life in seconds after it drops.
  const wentOff = res.map((r, i) => {
    const puddle = seg?.scene.steps[i].drop;
    return Boolean(seg && r.drop && puddle && s.time >= seg.due[i] + puddle.life);
  });
  const gone = wentOff.filter(Boolean).length;
  const scene = sceneOnClock(s, seg);
  const quarterTurns = seg ? seg.quarterTurns : 0;
  const boss = bossOnClock(s, seg, scene.scene, res.length, lastHit);
  // The marker's next spot, in blue on the player, once the answers before it are in.
  const target = s.mode === "watch" ? targetZone(s) : null;
  // The weapons that have spawned, when the mechanic spawns them on the clock.
  const spawned = seg?.spawns ? seg.spawns.filter((at) => s.time >= at).length : undefined;
  // The scene and the boss each give the key of what they cover; the rest is here.
  const key = `${si}:${scene.key}:${boss.key}:${res.length}:${showLast}:${gone}:${target ? "t" : ""}:${spawned}:${s.paused}:${s.waitingForGo}`;
  return {
    key,
    si,
    scene: scene.scene,
    quarterTurns,
    results: [...res],
    showLast,
    boss: boss.boss,
    wentOff,
    target,
    spawned,
    paused: s.paused,
    waitingForGo: s.waitingForGo,
  };
}

/** The scene on the arena at the fight clock's time: the segment's, or between mechanics an
    empty arena, with what the clock changes on it (the split, a platform that is gone, the
    attacks that join it, the rocks). `key` changes when any of it does. */
function sceneOnClock(s: FightState, seg: FightSeg | null): { scene: Scene; key: string } {
  const plat = s.fight.platforms;
  const inSplit = Boolean(plat && s.time >= plat.split[0] && s.time < plat.split[1]);
  // A scene that splits the arena at one of its hits (splitAfter) is whole until that hit, on
  // the clock, whether or not you have answered that step yet.
  const splitAfter = seg?.scene.platforms?.splitAfter;
  const splitTime = seg && splitAfter !== undefined ? seg.due[splitAfter] : undefined;
  let sc: Scene = seg
    ? splitTime === undefined
      ? seg.scene
      : { ...seg.scene, platforms: s.time >= splitTime ? { ...seg.scene.platforms, splitAfter: undefined } : undefined }
    : inSplit
      ? { ...IDLE, platforms: {} }
      : IDLE;
  // A platform that is gone (`Fight.platforms.gone`) until the arena joins again.
  const lost = plat?.gone && s.time >= plat.gone.from && s.time < plat.split[1] ? plat.gone.side : undefined;
  if (lost && sc.platforms) sc = { ...sc, platforms: { ...sc.platforms, gone: { side: lost, afterStep: -1 } } };
  // The attacks that join the arena again (`Fight.platforms.join`).
  const join = plat?.join && s.time >= plat.join.from && s.time < plat.split[1] ? plat.join : undefined;
  if (join) sc = { ...sc, overlays: [...sc.overlays, ...join.overlays] };
  // The rocks that changed on the clock by now (Fight.rocks), and what goes off with them.
  const rocks = s.fight.rocks ? clockRocksAt(s.fight.rocks, s.time) : null;
  if (rocks) sc = { ...sc, overlays: [...sc.overlays, ...rocks.pieces] };
  return { scene: sc, key: `${inSplit}:${sc.platforms !== undefined}:${lost}:${join !== undefined}:${rocks?.key}` };
}

/** Where the boss stands and faces at the fight clock's time, on the scene `sc` of segment `seg`,
    with `answered` steps answered, the last one hit at `lastHit`. He always faces a way: where
    the mechanic gives him none, he keeps the facing he last had (facingAt). `key` changes when he
    moves or turns. */
function bossOnClock(
  s: FightState,
  seg: FightSeg | null,
  sc: Scene,
  answered: number,
  lastHit: number,
): { boss: Boss | null; key: string } {
  const placed = bossPlaced(s, seg, sc, answered, lastHit);
  const boss = placed.boss && placed.boss.f == null ? { ...placed.boss, f: facingAt(s.fight, s.time) } : placed.boss;
  return { boss, key: `${placed.key}:${boss?.f}` };
}

/** The boss of a crowd mechanic on the clock at time t (Fight.crowd), which you do not play, as
    its scene places him once its hits so far have gone off. It places him when you play nothing
    then, and when it turns him step by step (bossByStep) and the mechanic you play beside it does
    not (in M11S the OT waits through the first Great Wall of Fire while the boss follows the MT).
    Else null. */
function crowdBoss(f: Fight, t: number, seg: FightSeg | null): { boss: Boss | null; key: string } | null {
  const crowd = (f.crowd ?? []).find((c) => t >= c.from && t <= c.due[c.due.length - 1] + SEG_STAYS);
  if (!crowd || (seg && (!crowd.scene.bossByStep || seg.scene.bossByStep))) return null;
  const hits = crowd.due.filter((at) => t >= at).length;
  const sc = crowd.scene;
  const boss = sc.bossByStep ? sc.bossByStep(hits) : sc.boss ? rotOverlay(sc.boss, crowd.quarterTurns) : null;
  return { boss, key: `crowd${crowd.from}:${hits}` };
}

/** Where the mechanic on the clock places the boss, and his facing if it gives one (bossOnClock). */
function bossPlaced(s: FightState, seg: FightSeg | null, sc: Scene, answered: number, lastHit: number): { boss: Boss | null; key: string } {
  const crowd = crowdBoss(s.fight, s.time, seg);
  if (crowd) return crowd;
  const stay = seg ? null : bossBetween(s.fight, s.time);
  if (stay) return { boss: stay.boss, key: `stay${stay.si}` };
  const turned = Boolean(seg?.turn && s.time >= seg.turn.at);
  // After a weapon hits, he turns to face the next one, then lands on it at its jump time.
  const facing = answered > 0 && s.time >= lastHit + s.fight.turnAfter;
  const landTime = seg ? jumpTime(seg, answered) : undefined;
  const jumped = Boolean(seg && landTime !== undefined && s.time >= landTime && jumpsNext(seg.scene, answered));
  let boss: Boss | null = sc.bossByStep
    ? sc.bossByStep(answered + (jumped ? 1 : 0))
    : sc.boss
      ? rotOverlay(sc.boss, seg ? seg.quarterTurns : 0)
      : null;
  // In the middle, before his cast, he faces no weapon. When the cast starts he turns to the first one.
  if (boss && seg?.turn && boss.x === CENTER[0] && boss.y === CENTER[1]) boss = { ...boss, f: turned ? seg.turn.f : null };
  // Once he has landed, he faces the way he jumped.
  if (boss && facing && !jumped) boss = facingNext(sc, answered, boss);
  return { boss, key: `${turned}:${facing}:${jumped}` };
}

/** The correct area of the marker's next spot, when the answers before it are in. */
function targetZone(s: FightState): Zone | null {
  const target = nextStop(s.route, s.time);
  if (!target || lookHold(s, target.si) >= 0) return null;
  const seg = s.fight.segs[target.si];
  const res = s.results[target.si];
  if (res.length !== target.stepIndex) return null;
  return askedZone(seg.scene.steps[target.stepIndex], res, seg.quarterTurns) ?? null;
}

/** Whether the mechanic's tethers have resolved at the fight clock's time: from its segment's
    `tethers.until`, or else the hit of its step `tethers.resolveStep`, on, until the next mechanic. */
export function tethersResolved(s: FightState): boolean {
  const si = activeSeg(s.fight, s.time);
  const seg = si >= 0 ? s.fight.segs[si] : null;
  if (seg?.tethers) return s.time >= seg.tethers.until;
  const j = seg?.scene.tethers?.resolveStep;
  return seg != null && j != null && s.time >= seg.due[j];
}

/** Whether the tethers a player takes (Scene.tethers.take) show at the fight clock's time: from
    its segment's `tethers.from`, or else from when their step is asked, until they resolve. */
export function takeTethersShown(s: FightState): boolean {
  const si = activeSeg(s.fight, s.time);
  const seg = si >= 0 ? s.fight.segs[si] : null;
  const takes = seg?.scene.tethers?.take;
  if (!seg || !takes || tethersResolved(s)) return false;
  return seg.tethers ? s.time >= seg.tethers.from : s.results[si].length >= (takes.fromStep ?? 0);
}
