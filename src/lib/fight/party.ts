// Where the players stand on the fight clock: you, the other players and the tanks.

import type { Point, SlotName, StepResult, TankSpots } from "../../types";
import { partyRoutes, partyWent, type YouAt } from "../partyRoute";
import { restOf } from "../rest";
import { correctRoute, runnerAt, type Stop } from "../route";
import type { FightState } from "./clock";

/** The other players' routes: on the player, the correct spots; in the run, the spots of the steps
    you answered, where the party went, each from when you answered it. */
export function partyRoutesOf(s: FightState): Map<SlotName, Stop[]> {
  const correct = s.mode === "watch" ? s.route : correctRoute(s.fight);
  const correctAt = (si: number, j: number): YouAt | null => correct.find((x) => x.si === si && x.j === j) ?? null;
  if (s.mode === "watch") return partyRoutes(s.fight, correctAt);
  const answered = (si: number, j: number): StepResult | undefined => s.results[si]?.[j];
  return partyRoutes(
    s.fight,
    (si, j) => {
      const r = answered(si, j);
      return r ? { p: partyWent(r), z: r.z } : correctAt(si, j);
    },
    (si, j) => {
      if (!answered(si, j)) return undefined;
      return s.clicks.find((c) => c.si === si && c.j === j)?.t ?? s.fight.segs[si].due[j];
    },
  );
}

/** Where a player's marker is at the fight time: yours on your route, each other player's on
    theirs (from partyRoutesOf). */
export function playerAt(s: FightState, who: SlotName, routes: Map<SlotName, Stop[]>): Point {
  if (who === s.fight.slot) return youAt(s).at;
  return runnerAt(routes.get(who) ?? [], s.t, restOf(s.fight, who)).at;
}

/** The last answer of youAt, for each fight clock. */
const youCache = new WeakMap<FightState, { t: number; route: Stop[]; out: ReturnType<typeof runnerAt> }>();

/** Where your marker is at the fight time, and the stop it runs to. More than one part of the
    screen asks on each frame (the arena's framing, your marker), so it is worked out once per
    moment of the clock and route. */
export function youAt(s: FightState): ReturnType<typeof runnerAt> {
  const was = youCache.get(s);
  if (was && was.t === s.t && was.route === s.route) return was.out;
  const out = runnerAt(s.route, s.t, restOf(s.fight, s.fight.slot));
  youCache.set(s, { t: s.t, route: s.route, out });
  return out;
}

/** Where the two tanks' markers are at the fight time, for the hit of a tank buster. */
export function tanksAt(s: FightState): TankSpots {
  const routes = partyRoutesOf(s);
  return { MT: playerAt(s, "MT", routes), OT: playerAt(s, "OT", routes) };
}
