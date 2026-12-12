// The standing test on Watch the Correct Moves, for every fight: two players who both stand still
// never stand on top of each other. Every arena draws each mark where its player stands, so such a
// pair would hide one mark under the other. Players who walk past each other may overlap for a
// moment; a party stack, a light party stack and the rest formation never do. When a fight fails
// it, fix its routes or its spots (with the owner), never the drawing.
// Each job type's test is a file of its own in test/data/fights/standing/, so the four run side by
// side; each calls assertStandApart. Practice's is there too.

import { assert } from "vitest";
import { newFightState, partyRoutesOf } from "../src/lib/fight";
import { dist } from "../src/lib/geometry";
import { partyOf, READY_ROLES, type ReadyJobType, type ReadyRole } from "../src/lib/party";
import { type RestAt, restOf } from "../src/lib/rest";
import { runnerAt, type Stop } from "../src/lib/route";
import type { Fight, Point, Role } from "../src/types";
import { HALF_MARK } from "./points";

/** How often the test looks between hits, in seconds of fight time. */
const EVERY = 1;
/** How long before a moment a player must stand on the same point to count as still, in seconds. */
const STILL_FOR = 0.25;

/** A rest spot lookup that works each time out once. The runner asks for the rest spot at the
    same few times (each mechanic's show time) on every call, and each answer scans the fight. */
function once(rest: RestAt): RestAt {
  const known = new Map<number, ReturnType<RestAt>>();
  return (t) => {
    const was = known.get(t);
    if (was) return was;
    const now = rest(t);
    known.set(t, now);
    return now;
  };
}

/** Where each route's runner is at fight time t: you and the other players. */
const placesAt = (rests: ReadonlyMap<Role, RestAt>, routes: ReadonlyMap<Role, Stop[]>, t: number): [Role, Point][] =>
  [...routes].map(([who, route]) => {
    const rest = rests.get(who);
    if (!rest) throw new Error(`no rest spot for ${who}`);
    return [who, runnerAt(route, t, rest).at];
  });

/** The moments to look at: every hit, when the players stand on their spots, and once a second. */
function momentsOf(f: Fight): number[] {
  const hits = f.segs.flatMap((seg) => seg.due);
  const ticks = Array.from({ length: Math.floor(f.end / EVERY) }, (_x, i) => (i + 1) * EVERY);
  return [...new Set([...hits, ...ticks])].filter((t) => t >= STILL_FOR && t <= f.end).sort((a, b) => a - b);
}

/** The roles of one job type, for its file. */
export const rolesOf = (jobType: ReadyJobType): ReadyRole[] => READY_ROLES.filter((role) => partyOf(role).jobType === jobType);

/** Fails when two players who both stand still stand on top of each other, at any moment of one
    full fight on Watch the Correct Moves, played as `role`. */
export function assertStandApart(f: Fight, role: Role): void {
  const s = newFightState("watch", f, { paused: true });
  const routes = new Map(partyRoutesOf(s));
  routes.set(role, s.route);
  const rests = new Map([...routes.keys()].map((who) => [who, once(restOf(f, who))]));
  for (const t of momentsOf(f)) {
    const was = placesAt(rests, routes, t - STILL_FOR);
    const still = placesAt(rests, routes, t).filter(([, p], i) => dist(p, was[i][1]) < 0.01);
    for (let a = 0; a < still.length; a++)
      for (let b = a + 1; b < still.length; b++) {
        if (dist(still[a][1], still[b][1]) >= HALF_MARK) continue;
        const seg = f.segs.find((x) => t >= x.from && t <= (x.due.at(-1) ?? x.from) + 3)?.title ?? "between mechanics";
        assert.fail(`${role}, ${seg} at ${t.toFixed(2)} s: ${still[a][0]} and ${still[b][0]} stand on each other`);
      }
  }
}
