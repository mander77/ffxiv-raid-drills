// Where the players stand on the fight clock: you, the other players and the tanks.

import type { Fight, Point, Role, StepResult, TankSpots } from "../../types";
import { partyRoutes, partyWent, type YourSpot } from "../partyRoute";
import { restOf } from "../rest";
import { correctRoute, runnerAt, type Stop } from "../route";
import type { FightState } from "./clock";

/** The correct route of each fight. In the run, the party falls back on it for a step you have not
    answered. A fight never changes, so it is worked out once. */
const correctCache = new WeakMap<Fight, Stop[]>();
function correctOf(f: Fight): Stop[] {
  let route = correctCache.get(f);
  if (!route) {
    route = correctRoute(f);
    correctCache.set(f, route);
  }
  return route;
}

/** The last routes partyRoutesOf built for each fight clock, with what they were built from. */
const routesCache = new WeakMap<FightState, { fight: Fight; route: Stop[]; answers: StepResult[]; routes: Map<Role, Stop[]> }>();

/** The other players' routes: on the player, the correct spots; in the run, the spots of the steps
    you answered, where the party went, each from when you answered it. Both the party's markers
    and the tanks of a hit ask for them, and they take a while to build, so they are built again
    only when they can change: on the player never (they follow the correct route), in the run when
    an answer comes in. */
export function partyRoutesOf(s: FightState): Map<Role, Stop[]> {
  const answers = s.mode === "watch" ? [] : s.results.flat();
  const was = routesCache.get(s);
  const same =
    was &&
    was.fight === s.fight &&
    was.route === s.route &&
    was.answers.length === answers.length &&
    was.answers.every((r, i) => r === answers[i]);
  if (was && same) return was.routes;
  const routes = buildPartyRoutes(s);
  routesCache.set(s, { fight: s.fight, route: s.route, answers, routes });
  return routes;
}

function buildPartyRoutes(s: FightState): Map<Role, Stop[]> {
  const correct = s.mode === "watch" ? s.route : correctOf(s.fight);
  const correctAt = (si: number, j: number): YourSpot | null => correct.find((x) => x.si === si && x.stepIndex === j) ?? null;
  if (s.mode === "watch") return partyRoutes(s.fight, correctAt);
  const answered = (si: number, j: number): StepResult | undefined => s.results[si]?.[j];
  return partyRoutes(
    s.fight,
    (si, j) => {
      const r = answered(si, j);
      return r ? { spot: partyWent(r), zone: r.zone } : correctAt(si, j);
    },
    (si, j) => {
      if (!answered(si, j)) return undefined;
      return s.clicks.find((c) => c.si === si && c.stepIndex === j)?.time ?? s.fight.segs[si].due[j];
    },
  );
}

/** Where a player's marker is at the fight time: yours on your route, each other player's on
    theirs (from partyRoutesOf). */
export function playerAt(s: FightState, who: Role, routes: Map<Role, Stop[]>): Point {
  if (who === s.fight.role) return youAt(s).at;
  return runnerAt(routes.get(who) ?? [], s.time, restOf(s.fight, who)).at;
}

/** The last answer of youAt, for each fight clock. */
const youCache = new WeakMap<FightState, { t: number; route: Stop[]; out: ReturnType<typeof runnerAt> }>();

/** Where your marker is at the fight time, and the stop it runs to. More than one part of the
    screen asks on each frame (the arena's framing, your marker), so it is worked out once per
    moment of the clock and route. */
export function youAt(s: FightState): ReturnType<typeof runnerAt> {
  const was = youCache.get(s);
  if (was && was.t === s.time && was.route === s.route) return was.out;
  const out = runnerAt(s.route, s.time, restOf(s.fight, s.fight.role));
  youCache.set(s, { t: s.time, route: s.route, out });
  return out;
}

/** Where the two tanks' markers are at the fight time, for the hit of a tank buster. */
export function tanksAt(s: FightState): TankSpots {
  const routes = partyRoutesOf(s);
  return { MT: playerAt(s, "MT", routes), OT: playerAt(s, "OT", routes) };
}
