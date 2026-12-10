// Every fight, the test fight too: two players who both stand still never stand on top of each
// other, on Watch the Correct Moves and in Practice (the Learn pictures: pictures.test.tsx). Every
// arena draws each mark where its player stands, so such a pair would hide one mark under the other. Players who walk past each other may overlap
// for a moment; a party stack, a light party stack and the rest formation never do. When a fight
// fails it, fix its routes or its spots (with the owner), never the drawing.

import { assert, describe } from "vitest";
import { arenaPieces } from "../../../src/lib/arenaPieces";
import { newFightState, partyRoutesOf } from "../../../src/lib/fight";
import { dist } from "../../../src/lib/geometry";
import { READY_ROLES } from "../../../src/lib/party";
import { restOf } from "../../../src/lib/rest";
import { runnerAt, type Stop } from "../../../src/lib/route";
import type { Fight, Point, Role } from "../../../src/types";
import { ENGINE_FIGHTS, eachFight, MANY_FIGHTS_TIMEOUT, engineFightTest as test } from "../../fights";
import { correctResults, drillsWithParty, scenesOf } from "../../party";
import { closestApart, HALF_MARK } from "../../points";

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
  // One test per role, so each has the time of a test that builds many fights.
  test.for(READY_ROLES)(
    "on Watch the Correct Moves as %s, for every code and pick",
    { timeout: MANY_FIGHTS_TIMEOUT },
    (role, { fights }) => {
      eachFight(fights(data, role), (f) => {
        const s = newFightState("watch", f, { paused: true });
        const routes = new Map(partyRoutesOf(s));
        routes.set(role, s.route);
        for (const t of momentsOf(f)) {
          const was = placesAt(f, routes, t - STILL_FOR);
          const still = placesAt(f, routes, t).filter(([, p], i) => dist(p, was[i][1]) < 0.01);
          for (let a = 0; a < still.length; a++)
            for (let b = a + 1; b < still.length; b++) {
              if (dist(still[a][1], still[b][1]) >= HALF_MARK) continue;
              const seg = f.segs.find((x) => t >= x.from && t <= (x.due.at(-1) ?? x.from) + 3)?.title ?? "between mechanics";
              assert.fail(`${role}, ${seg} at ${t.toFixed(2)} s: ${still[a][0]} and ${still[b][0]} stand on each other`);
            }
        }
      });
    },
  );
});

describe.each(ENGINE_FIGHTS)("$id: in Practice no two marks stand on top of each other", (data) => {
  test("before and after each correct answer, for every drill, role and code", { timeout: MANY_FIGHTS_TIMEOUT }, () => {
    for (const d of drillsWithParty(data))
      for (const { sc, k, s: role, code } of scenesOf(data, d)) {
        const results = correctResults(sc);
        for (let n = 0; n <= results.length; n++) {
          // Every player mark Practice draws: the others, your start, and the marks the scene draws.
          const a = arenaPieces({
            scene: sc,
            quarterTurns: k,
            results: results.slice(0, n),
            showLast: n > 0,
            hint: false,
            sizes: data.arena,
          });
          const drawn = [
            ...a.base.marks,
            ...a.reveal.marks,
            ...a.cues.marks,
            ...(a.tetherMark ? [a.tetherMark] : []),
            ...(a.head ? [a.head.mark] : []),
          ];
          const marks: Point[] = [
            ...a.others.map(([, p]) => p),
            ...(a.myStart ? [a.myStart] : []),
            ...drawn.flatMap((o): Point[] => (o.t === "mark" ? [[o.x, o.y]] : [])),
          ];
          assert.isAtLeast(closestApart(marks), HALF_MARK, `${d.id} ${role} ${code}, after ${n} answers`);
        }
      }
  });
});
