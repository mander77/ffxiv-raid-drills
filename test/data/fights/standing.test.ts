// Every fight, the test fight too: on Watch the Correct Moves, two players who both stand still
// never stand on top of each other. The fight clock draws each mark where its player stands, so
// such a pair would hide one mark under the other. Players who walk past each other may overlap
// for a moment; a party stack, a light party stack and the rest formation never do. When a fight
// fails it, fix its routes or its spots (with the owner), never the drawing.

import { assert, describe } from "vitest";
import { newFightState, partyRoutesOf } from "../../../src/lib/fight";
import { dist } from "../../../src/lib/geometry";
import { READY_ROLES } from "../../../src/lib/party";
import { restOf } from "../../../src/lib/rest";
import { runnerAt, type Stop } from "../../../src/lib/route";
import type { Fight, Point, Role } from "../../../src/types";
import { ENGINE_FIGHTS, eachFight, MANY_FIGHTS_TIMEOUT, engineFightTest as test } from "../../fights";

/** How close two players who stand still may stand, in arena units. A mark is 4.8 units across:
    a tight stack in a small area packs players 2.6 apart, and both marks show. */
const STILL_APART = 2.5;
/** How often the test looks between hits, in seconds of fight time. */
const EVERY = 1;
/** How long before a moment a player must stand on the same point to count as still, in seconds. */
const STILL_FOR = 0.25;

/** Where each route's runner is at fight time t: you and the other players. */
const placesAt = (f: Fight, routes: ReadonlyMap<Role, Stop[]>, t: number): [Role, Point][] =>
  [...routes].map(([who, route]) => [who, runnerAt(route, t, restOf(f, who)).at]);

/** The moments to look at: every hit, when the players stand on their spots, and once a second. */
function momentsOf(f: Fight): number[] {
  const hits = f.segs.flatMap((seg) => seg.due);
  const ticks = Array.from({ length: Math.floor(f.end / EVERY) }, (_x, i) => (i + 1) * EVERY);
  return [...new Set([...hits, ...ticks])].filter((t) => t >= STILL_FOR && t <= f.end).sort((a, b) => a - b);
}

describe.each(ENGINE_FIGHTS)("$id: players who stand still never stand on top of each other", (data) => {
  test("on Watch the Correct Moves, for every role, code and pick", { timeout: MANY_FIGHTS_TIMEOUT }, ({ fights }) => {
    for (const role of READY_ROLES)
      eachFight(fights(data, role), (f) => {
        const s = newFightState("watch", f, { paused: true });
        const routes = new Map(partyRoutesOf(s));
        routes.set(role, s.route);
        for (const t of momentsOf(f)) {
          const was = placesAt(f, routes, t - STILL_FOR);
          const still = placesAt(f, routes, t).filter(([, p], i) => dist(p, was[i][1]) < 0.01);
          for (let a = 0; a < still.length; a++)
            for (let b = a + 1; b < still.length; b++) {
              if (dist(still[a][1], still[b][1]) >= STILL_APART) continue;
              const seg = f.segs.find((x) => t >= x.from && t <= (x.due.at(-1) ?? x.from) + 3)?.title ?? "between mechanics";
              assert.fail(`${role}, ${seg} at ${t.toFixed(2)} s: ${still[a][0]} and ${still[b][0]} stand on each other`);
            }
        }
      });
  });
});
