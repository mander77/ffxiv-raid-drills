// The route your marker runs in the full fight: from spot to spot, leaving each spot just after
// its hit. "Watch the Correct Moves" runs the correct spots, and the run goes to your own clicks.
// The position comes from the fight time, so pausing, the slider and the speed setting stay in
// step with it.
//
// Distances are in arena units: the arena is 100 units across, whatever its size in yalms.
import type { Fight, FightSeg, Point, StepResult, Zone } from "../types";
import { dist, inZone, polar, rot, thrownTo, zoneCenter } from "./geometry";
import { type RestAt, restOf } from "./rest";
import { askedZone, scoreClick } from "./scoring";

/** Normal movement speed, in arena units a second: about 6 yalms a second on an arena 40 yalms
    across (6 / 0.4). Tune it here. */
export const MOVEMENT_SPEED = 15;
/** How long after a hit the runner starts to move, in seconds. */
export const REACT = 0.2;
/** How long after a mechanic appears the runner starts to move to its first spot, in seconds.
    Dance of Domination shows its lines only 4.5 seconds before the pair stacks, so this is short. */
export const SHOW_DELAY = 0.5;
/** A quiet stretch at least this long (seconds from a hit to the next mechanic) sends the runner
    to its spot of the rest formation (rest.ts), when the next mechanic has no pre-position of
    its own. */
export const REST_GAP = 8;
/** How long a knockback takes to throw you to where you land, in seconds: the app's choice, a
    quick flight that you can follow by eye. */
export const THROW_TIME = 0.6;
/** How close counts as already there, for a move before a mechanic, in arena units. The app's
    choice: closer than this, the runner does not move. */
const NEAR = 0.5;

/** One stop on a route: a spot the runner goes to, and when. */
export interface Stop {
  /** Where the runner stands for the hit. */
  spot: Point;
  /** The hit the spot is for, in seconds into the fight. */
  hitTime: number;
  /** When that mechanic (or this step of it) appears on the arena: the runner leaves no earlier. */
  showTime: number;
  /** The segment the stop answers: its index in `Fight.segs`. A crowd mechanic's stops (on the
      other players' routes) count on past the end: `Fight.segs.length + i` for `Fight.crowd[i]`. */
  si: number;
  /** The step of that segment the stop answers. -1 is another player's start spot of the
      mechanic (partyRoute.ts), which answers no step. */
  j: number;
  /** The segment's own pre-position, when it has one: a first move known in advance. */
  pre?: Point;
  /** A look-ahead step: it has an answer (the click), but nobody moves there, so the runner
      skips it. */
  lookAhead?: boolean;
  /** When you clicked the spot, or answered its step in the run: the runner goes there only then. */
  clickTime?: number;
  /** The runner goes straight from its last spot, never by its rest spot: your own click in the
      run (it joins the route only when you click, and a rest walk would have started before
      that), and the first move of a mechanic on the split arena after another one there (the
      rest formation stands in the gap between the platforms). */
  straight?: boolean;
  /** A knockback at the hit: it throws the runner `dist` units straight away from `from`. */
  knock?: { from: Point; dist: number };
  /** The step's correct area, on the correct route: the players who stack with you stay in it. */
  zone?: Zone;
}

/** A step's knockback, turned with the arena, for its stop. */
const knockOf = (k: { from: Point; dist: number } | undefined, turn: number): Pick<Stop, "knock"> =>
  k ? { knock: { from: rot(k.from, turn), dist: k.dist } } : {};

/** When step j of a mechanic appears for the runner: when the mechanic does, but a step hidden
    until the boss turns (FightSeg.turn) only once he turns, a step whose piece spawns only
    once it spawns, and a step after one whose attack goes on hitting (FightSeg.lastHits) only
    after its last hit. Before that, nobody can know where to go, or must not leave. */
export const showOf = (seg: FightSeg, j: number): number => {
  const turn = seg.turn && j >= seg.scene.steps.length - seg.turn.hidden ? seg.turn.at : seg.from;
  // A step whose attack goes on hitting is held until its last hit: the next one shows after it.
  const held = j > 0 ? (seg.lastHits?.[j - 1] ?? seg.from) : seg.from;
  return Math.max(seg.from, turn, seg.spawns?.[j] ?? seg.from, held);
};

/** The middle of the spot to stand on in zone z, coming from `from`. Mostly the middle of the
    zone (a circle or a box) or its shown point (an area with a rule), because standing on the edge
    of a spread or a stack can clip the players next to you. When a rule area shows several
    separate spots that are all correct (the four open gaps for a spread), it is the middle of the
    nearest one, the way a player picks one. */
function middleOf(z: Zone, from: Point): Point {
  if (!("fn" in z)) return zoneCenter(z);
  const choices = z.show.flatMap((sh): Point[] => ("c" in sh && z.fn(sh.c) ? [sh.c] : []));
  if (choices.length < 2) return z.label;
  return choices.reduce((a, b) => (dist(a, from) <= dist(b, from) ? a : b));
}

/** How far your correct spot keeps from the other players who stand still at a step, in arena
    units. The app's choice: a mark is 4.8 units across and yours has a glow round it, so at this
    distance yours covers none of their names. */
export const OFF_OTHERS = 5;
/** The rings tried around a spot for a free one, in arena units, and the step between the points
    on each, in degrees. */
const FREE_RINGS = Array.from({ length: 30 }, (_x, i) => 0.5 * (i + 1)),
  FREE_ARC = 15;

/** Spot p, or when it stands on another player who stands still (`others`), the nearest point
    inside zone z that is clear of them all, so your marker never stops on top of them. Still in
    z, so it stays correct. With no room in z, p. */
function clearOf(p: Point, z: Zone, others: readonly Point[]): Point {
  const clear = (q: Point): boolean => others.every((o) => dist(q, o) >= OFF_OTHERS);
  if (clear(p)) return p;
  for (const r of FREE_RINGS) {
    let best: Point | undefined;
    for (let i = 0; i < 360 / FREE_ARC; i++) {
      const q = polar(i * FREE_ARC, r, p);
      if (inZone(q, z) && clear(q) && (!best || dist(q, p) < dist(best, p))) best = q;
    }
    if (best) return best;
  }
  return p;
}

/** The correct spots of the whole fight, in time order. "Watch the Correct Moves" answers with these
    same points. Each one is the middle of its spot (see middleOf), off any other player who
    stands still there (see clearOf). A step with a best spot goes
    there instead: a few steps in from the sword pocket's inner corner. A spot that depends on the
    steps before it (a puddle, for example) is worked out from these answers. */
export function correctRoute(f: Fight): Stop[] {
  const rest = restOf(f, f.role);
  return f.segs
    .flatMap((seg, si) => {
      const res: StepResult[] = [],
        pre = seg.pre;
      let from = pre ?? rest(seg.from).p; // the runner meets the mechanic at its pre-position, or at rest
      return seg.scene.steps.flatMap((st, j): Stop[] => {
        const z = askedZone(st, res, seg.quarterTurns);
        if (!z) return [];
        // The other players with a set spot of their own at this step (not with you).
        const others = Object.values(st.party ?? {}).flatMap((x): Point[] => (x === "you" ? [] : [rot(x, seg.quarterTurns)]));
        const p = st.stand && !st.lookAhead ? rot(st.stand, seg.quarterTurns) : clearOf(middleOf(z, from), z, others);
        const scored = scoreClick(st, res, seg.quarterTurns, p);
        if (scored) res.push(scored);
        if (!st.lookAhead) from = p; // a look-ahead does not move the runner
        return [
          {
            spot: p,
            hitTime: seg.due[j],
            showTime: showOf(seg, j),
            si,
            j,
            zone: z,
            ...(pre ? { pre } : {}),
            ...(st.lookAhead ? { lookAhead: true } : {}),
            ...knockOf(st.knock, seg.quarterTurns),
          },
        ];
      });
    })
    .sort((a, b) => a.hitTime - b.hitTime);
}

/** Your own clicks as a route, for the run. `j` is the step each click
    answered, and `t` is when you clicked. Only your clicks move the marker, so it takes no
    pre-position of its own: that could show where a mechanic starts before you click. */
export function clickRoute(f: Fight, clicks: Array<{ si: number; j: number; spot: Point; t?: number }>): Stop[] {
  return clicks
    .flatMap((c): Stop[] => {
      const seg = f.segs[c.si],
        hit = seg?.due[c.j];
      return seg && hit != null
        ? [
            {
              spot: c.spot,
              hitTime: hit,
              showTime: showOf(seg, c.j),
              si: c.si,
              j: c.j,
              ...(c.t != null ? { clickTime: c.t, straight: true } : {}),
              lookAhead: seg.scene.steps[c.j]?.lookAhead,
              ...knockOf(seg.scene.steps[c.j]?.knock, seg.quarterTurns),
            },
          ]
        : [];
    })
    .sort((a, b) => a.hitTime - b.hitTime);
}

/** A route's stops the runner moves to: all but the look-ahead ones. A route never changes once
    built, so each one is filtered once (runnerAt runs on every frame, for every player). */
// TS note: a WeakMap is a Dictionary whose keys are objects; an entry goes when its key is no
// longer used anywhere, so old routes do not pile up.
const moveCache = new WeakMap<readonly Stop[], Stop[]>();
function movesOf(route: readonly Stop[]): Stop[] {
  let moves = moveCache.get(route);
  if (!moves) {
    moves = route.filter((stop) => !stop.lookAhead);
    moveCache.set(route, moves);
  }
  return moves;
}

/** Where a runner stands, and from when it may leave there: a move never leaves before the runner
    got to where it starts from, so a late runner walks on from there and never skips ahead. */
interface RunnerPlace {
  at: Point;
  free: number;
}

/** A move at time t: still under way (`moving`, where the runner is now), or over (`done`, the
    runner where it ended). */
type Move = { moving: Point } | { done: RunnerPlace };

/** The point a share `k` (0 to 1) of the way from a to b. */
const between = (a: Point, b: Point, k: number): Point => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

/** One straight move to p at MOVEMENT_SPEED, leaving at `leave`, or once the runner is free if that
    is later. A runner already at p does not move. */
function moveTo(r: RunnerPlace, p: Point, leave: number, t: number): Move {
  if (r.at[0] === p[0] && r.at[1] === p[1]) return { done: r };
  const leaves = Math.max(leave, r.free),
    arrives = leaves + dist(r.at, p) / MOVEMENT_SPEED;
  if (t < leaves) return { moving: r.at };
  if (t < arrives) return { moving: between(r.at, p, (t - leaves) / (arrives - leaves)) };
  return { done: { at: p, free: arrives } };
}

/** A move to p, unless the runner is already about there (within NEAR): then it stays. */
const moveIfFar = (r: RunnerPlace, p: Point, leave: number, t: number): Move =>
  dist(r.at, p) > NEAR ? moveTo(r, p, leave, t) : { done: r };

/** A knockback: the runner is thrown at the hit, or once a late runner gets to the spot, over
    THROW_TIME, to where it lands. */
function thrown(r: RunnerPlace, knock: NonNullable<Stop["knock"]>, hitTime: number, t: number): Move {
  const starts = Math.max(hitTime, r.free);
  if (t < starts) return { moving: r.at };
  const land = thrownTo(knock.from, knock.dist, r.at),
    k = (t - starts) / THROW_TIME;
  return k < 1 ? { moving: between(r.at, land, k) } : { done: { at: land, free: starts + THROW_TIME } };
}

/** Before a mechanic after a quiet stretch: to the rest spot around the boss where the last
    mechanic left him, once he stands there, and to the new rest spot if he moves (back to the
    middle) before the mechanic shows. */
function toRest(r: RunnerPlace, rest: RestAt, leave: number, showTime: number, t: number): Move {
  const first = rest(leave),
    leaves = Math.max(leave, first.since + REACT);
  // When the runner gets to the first rest spot, leaving on time: the second move leaves no earlier.
  const arrives = leaves + dist(r.at, first.p) / MOVEMENT_SPEED;
  const toFirst = moveIfFar(r, first.p, leaves, t);
  if ("moving" in toFirst) return toFirst;
  const later = rest(Math.min(t, showTime));
  return later.since > first.since ? moveIfFar(toFirst.done, later.p, Math.max(arrives, later.since + REACT), t) : toFirst;
}

/** The runner's move before the first spot of a mechanic: to its pre-position (Stop.pre), to the
    rest spot after a quiet stretch of REST_GAP seconds or more, or none (a `straight` stop never
    rests first). */
function beforeMechanic(r: RunnerPlace, stop: Stop, rest: RestAt, lastHit: number, t: number): Move {
  const leave = lastHit + REACT;
  if (stop.pre) return moveIfFar(r, stop.pre, leave, t);
  if (!stop.straight && stop.showTime - lastHit >= REST_GAP) return toRest(r, rest, leave, stop.showTime, t);
  return { done: r };
}

/** The marker's next stop at time t: the first one on the route that has shown and not hit yet,
    skipping look-ahead stops, or null. */
export const nextStop = (route: readonly Stop[], t: number): Stop | null =>
  movesOf(route).find((stop) => stop.hitTime > t && stop.showTime <= t) ?? null;

/** Where the runner is at time t, and its target: the stop for the next hit, once that mechanic is
    on the arena (null before it shows, and at the end).
    - It starts at its rest spot. `rest` gives the rest spot at a time, or is one fixed spot.
    - Before a mechanic it goes to the mechanic's pre-position, or after a quiet stretch to its
      rest spot (beforeMechanic).
    - It leaves for each spot SHOW_DELAY seconds after the mechanic appears, or, for your own
      click, as soon as you clicked; never before the hit of the spot it stands on, plus REACT.
    - It runs straight to each spot at MOVEMENT_SPEED, and waits there until the spot's hit.
    - A knockback throws it at the hit to where it lands; it moves on from there.
    - Look-ahead stops are skipped: the runner does not move for them. */
// TS note: `Point | RestAt` is a union: either a point or a function. Array.isArray tells them
// apart at run time, and TypeScript narrows the type inside each branch.
export function runnerAt(route: Stop[], t: number, rest: Point | RestAt): { at: Point; target: Stop | null } {
  const restAt: RestAt = Array.isArray(rest) ? () => ({ p: rest, since: -Infinity }) : rest;
  const moves = movesOf(route);
  const target = nextStop(route, t);
  let runner: RunnerPlace = { at: restAt(0).p, free: -Infinity },
    lastHit = -Infinity,
    segIndex = -1;
  for (const stop of moves) {
    if (stop.si !== segIndex) {
      segIndex = stop.si;
      const before = beforeMechanic(runner, stop, restAt, lastHit, t);
      if ("moving" in before) return { at: before.moving, target };
      runner = before.done;
    }
    const toSpot = moveTo(runner, stop.spot, Math.max(lastHit + REACT, stop.clickTime ?? stop.showTime + SHOW_DELAY), t);
    if ("moving" in toSpot) return { at: toSpot.moving, target };
    runner = toSpot.done;
    if (stop.knock) {
      const knocked = thrown(runner, stop.knock, stop.hitTime, t);
      if ("moving" in knocked) return { at: knocked.moving, target };
      runner = knocked.done;
      lastHit = runner.free;
    } else lastHit = stop.hitTime;
  }
  return { at: runner.at, target };
}
