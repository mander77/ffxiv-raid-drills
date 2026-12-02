// The route your marker runs in the full fight: from spot to spot, leaving each spot just after
// its hit. "Watch the Correct Moves" runs the correct spots, and the run goes to your own clicks.
// The position comes from the fight time, so pausing, the slider and the speed setting stay in
// step with it.
//
// Distances are in arena units: the arena is 100 units across, whatever its size in yalms.
import type { Fight, FightSeg, Point, StepResult, Zone } from "../types";
import { dist, rot, thrownTo, zoneCenter } from "./geometry";
import { type RestAt, restOf } from "./rest";
import { askedZone, scoreClick } from "./scoring";

/** Normal movement speed, in arena units a second: about 6 yalms a second on an arena 40 yalms
    across (6 / 0.4). Tune it here. */
export const MOVEMENT_SPEED = 15;
/** How long after a hit the player starts to move, in seconds. */
export const REACT = 0.2;
/** How long after a mechanic appears the player starts to move to its first spot, in seconds.
    Dance of Domination shows its lines only 4.5 seconds before the pair stacks, so this is short. */
export const SHOW_DELAY = 0.5;
/** A quiet stretch at least this long (seconds from a hit to the next mechanic) sends the player
    to their spot of the rest formation (rest.ts), when the next mechanic has no pre-position of
    its own. */
export const REST_GAP = 8;
/** How long a knockback takes to throw you to where you land, in seconds: the app's choice, a
    quick flight that you can follow by eye. */
export const THROW_TIME = 0.6;

/** One stop on the route: the spot `p`, the hit at `hitAt` (seconds into the fight) that the spot
    is for, and `showAt`, when that mechanic appears on the arena. `si` and `j` say which segment and
    step of the fight it answers. `pre` is the segment's own pre-position, when it has one: a
    first move known in advance. A `lookAhead` stop is a look-ahead step: it has an answer (the
    click), but the player does not move there, so the runner skips it. `clickAt` is when you
    clicked the spot, or answered its step in the run: the runner goes there only then. To a
    `straight` stop the runner goes straight from its last spot, never by its rest spot: your own
    click in the run (it joins the route only when you click, and a rest walk would have started
    before that), and the first move of a mechanic on the split arena after another one there
    (the rest formation stands in the gap between the platforms).
    `knock` is a knockback at the hit: it throws the runner `dist` units straight away from `from`.
    `z` is the step's correct area, on the correct route: the players who stack with you stay in it. */
export interface Stop {
  p: Point;
  hitAt: number;
  showAt: number;
  si: number;
  j: number;
  pre?: Point;
  lookAhead?: boolean;
  clickAt?: number;
  straight?: boolean;
  knock?: { from: Point; dist: number };
  z?: Zone;
}

/** A step's knockback, turned with the arena, for its stop. */
const knockOf = (k: { from: Point; dist: number } | undefined, turn: number): Pick<Stop, "knock"> =>
  k ? { knock: { from: rot(k.from, turn), dist: k.dist } } : {};

/** When step j of a mechanic appears for the player: when the mechanic does, but a step hidden
    until the boss turns (FightSeg.turn) only once he turns, and a step whose piece spawns only
    once it spawns. Before that, nobody can know where to go. */
export const showOf = (seg: FightSeg, j: number): number => {
  const turn = seg.turn && j >= seg.scene.steps.length - seg.turn.hidden ? seg.turn.at : seg.from;
  return Math.max(seg.from, turn, seg.spawns?.[j] ?? seg.from);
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

/** The correct spots of the whole fight, in time order. "Watch the Correct Moves" answers with these
    same points. Each one is the middle of its spot (see middleOf). A step with a best spot goes
    there instead: a few steps in from the sword pocket's inner corner. A spot that depends on the
    steps before it (a puddle, for example) is worked out from these answers. */
export function correctRoute(f: Fight): Stop[] {
  const rest = restOf(f, f.slot);
  return f.segs
    .flatMap((seg, si) => {
      const res: StepResult[] = [],
        pre = seg.pre;
      let from = pre ?? rest(seg.from).p; // the player meets the mechanic at its pre-position, or at rest
      return seg.scene.steps.flatMap((st, j): Stop[] => {
        const z = askedZone(st, res, seg.quarterTurns);
        if (!z) return [];
        const p = st.stand && !st.lookAhead ? rot(st.stand, seg.quarterTurns) : middleOf(z, from);
        const scored = scoreClick(st, res, seg.quarterTurns, p);
        if (scored) res.push(scored);
        if (!st.lookAhead) from = p; // a look-ahead does not move the player
        return [
          {
            p,
            hitAt: seg.due[j],
            showAt: showOf(seg, j),
            si,
            j,
            z,
            ...(pre ? { pre } : {}),
            ...(st.lookAhead ? { lookAhead: true } : {}),
            ...knockOf(st.knock, seg.quarterTurns),
          },
        ];
      });
    })
    .sort((a, b) => a.hitAt - b.hitAt);
}

/** Your own clicks as a route, for the run. `j` is the step each click
    answered, and `t` is when you clicked. Only your clicks move the marker, so it takes no
    pre-position of its own: that could show where a mechanic starts before you click. */
export function clickRoute(f: Fight, clicks: Array<{ si: number; j: number; p: Point; t?: number }>): Stop[] {
  return clicks
    .flatMap((c): Stop[] => {
      const seg = f.segs[c.si],
        hit = seg?.due[c.j];
      return seg && hit != null
        ? [
            {
              p: c.p,
              hitAt: hit,
              showAt: showOf(seg, c.j),
              si: c.si,
              j: c.j,
              ...(c.t != null ? { clickAt: c.t, straight: true } : {}),
              lookAhead: seg.scene.steps[c.j]?.lookAhead,
              ...knockOf(seg.scene.steps[c.j]?.knock, seg.quarterTurns),
            },
          ]
        : [];
    })
    .sort((a, b) => a.hitAt - b.hitAt);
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

/** Where the runner is at time t, and its target: the stop for the next hit, once that mechanic is
    on the arena (null before it shows, and at the end). The runner waits on each spot until that
    spot's hit, plus REACT, then runs straight to the next spot at MOVEMENT_SPEED. It leaves for the
    first spot of a mechanic SHOW_DELAY seconds after the mechanic appears, or, for your own click, as soon as
    you clicked (but not before the hit of the spot it stands on). Before a mechanic with its
    own pre-position (Stop.pre), it goes there just after the last hit. Before any other
    mechanic, after a quiet stretch of REST_GAP seconds or more, it goes to its rest spot, and
    again once the boss moves in that stretch (back to the middle): `home` gives the spot at a
    time, or is one fixed spot. A `straight` stop (Stop.straight) never rests first. Look-ahead
    stops are skipped: the player does not move for them. A stop with a knockback throws the
    runner at its hit, over THROW_TIME, to where it lands; it moves on from there. A run never
    leaves before the runner gets to where it starts from, so a late runner walks on from there
    and never skips ahead. The runner starts at its rest spot. */
// TS note: `Point | RestAt` is a union: either a point or a function. Array.isArray tells them
// apart at run time, and TypeScript narrows the type inside each branch.
export function runnerAt(route: Stop[], t: number, home: Point | RestAt): { at: Point; target: Stop | null } {
  const rest: RestAt = Array.isArray(home) ? () => ({ p: home, since: -Infinity }) : home;
  const moves = movesOf(route);
  const target = moves.find((stop) => stop.hitAt > t && stop.showAt <= t) ?? null;
  let at = rest(0).p,
    lastHit = -Infinity,
    segIndex = -1,
    // When the runner got to `at`: no run leaves before it, so a late arrival never jumps ahead.
    free = -Infinity;
  /* One straight run from `at` to p, leaving at `leave`, or once the runner gets to `at` if that
     is later. Returns where the runner is at t if t falls before the end of this run, or null
     when the run is over by t. */
  const leg = (p: Point, leave: number): Point | null => {
    // Already there: nothing to run, and the runner is still free from when it got there.
    if (at[0] === p[0] && at[1] === p[1]) return null;
    const leaves = Math.max(leave, free),
      arrive = leaves + dist(at, p) / MOVEMENT_SPEED;
    if (t < leaves) return at;
    if (t < arrive) {
      const progress = (t - leaves) / (arrive - leaves);
      return [at[0] + (p[0] - at[0]) * progress, at[1] + (p[1] - at[1]) * progress];
    }
    at = p;
    free = arrive;
    return null;
  };
  for (const stop of moves) {
    if (stop.si !== segIndex) {
      // the first move of a mechanic
      segIndex = stop.si;
      const leave = lastHit + REACT;
      if (stop.pre) {
        const go = dist(at, stop.pre) > 0.5 ? leg(stop.pre, leave) : null;
        if (go) return { at: go, target };
      } else if (!stop.straight && stop.showAt - lastHit >= REST_GAP) {
        // To the rest spot, around the boss where the last mechanic left him, once it can.
        const first = rest(leave),
          off = Math.max(leave, first.since + REACT);
        const arrive = off + dist(at, first.p) / MOVEMENT_SPEED;
        const go = dist(at, first.p) > 0.5 ? leg(first.p, off) : null;
        if (go) return { at: go, target };
        // When he moves before the mechanic (back to the middle), to the new rest spot.
        const later = rest(Math.min(t, stop.showAt));
        const again = later.since > first.since && dist(at, later.p) > 0.5 ? leg(later.p, Math.max(arrive, later.since + REACT)) : null;
        if (again) return { at: again, target };
      }
    }
    const step = leg(stop.p, Math.max(lastHit + REACT, stop.clickAt ?? stop.showAt + SHOW_DELAY));
    if (step) return { at: step, target };
    if (stop.knock) {
      // The throw starts at the hit, or once a late runner gets to the spot.
      const thrown = Math.max(stop.hitAt, free);
      if (t < thrown) return { at, target };
      const from = at,
        land = thrownTo(stop.knock.from, stop.knock.dist, at),
        progress = (t - thrown) / THROW_TIME;
      if (progress < 1) return { at: [from[0] + (land[0] - from[0]) * progress, from[1] + (land[1] - from[1]) * progress], target };
      at = land;
      free = lastHit = thrown + THROW_TIME;
      continue;
    }
    lastHit = stop.hitAt;
  }
  return { at, target };
}
