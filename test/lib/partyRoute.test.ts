// The other players on the arena: where each one stands at each step of a Practice scene, and
// each one's route on the fight clock, on every fight and on the made-up test fight. M11S's own
// cases are in test/data/fights/m11s/partyRoute.test.ts.
import { assert, describe, test } from "vitest";
import { FAN_APART } from "../../src/lib/fanMarks";
import { dist, inZone, rot } from "../../src/lib/geometry";
import { ROLE_NAMES } from "../../src/lib/party";
import { partyRoutes, partyStart, partyWent, type StackOptions, stackSpot, withYourSpot } from "../../src/lib/partyRoute";
import { restOf } from "../../src/lib/rest";
import { sceneRocksAt } from "../../src/lib/rocks";
import { correctRoute, runnerAt } from "../../src/lib/route";
import type { Point, Role } from "../../src/types";
import { CODES } from "../codes";
import { ENGINE_FIGHTS } from "../fights";
import { knownOf } from "../known";
import { correctResults, drillsWithParty, fightOf, partyAfter, scenesOf } from "../party";
import { HALF_MARK, nearDrawn } from "../points";

/** How close two players may stand: half a mark (HALF_MARK), so they never share one spot. The
    drawing fans out marks closer than FAN_APART a little more (fanMarks), so each shows. */
const APART = HALF_MARK;

describe.each(ENGINE_FIGHTS)("$id", (data) => {
  const reach = { hitbox: data.arena.hitbox, melee: data.arena.melee },
    rock = data.arena.rockR ?? 0,
    withParty = drillsWithParty(data);

  test("every step of a drill with the party has a spot for every other player", () => {
    for (const d of withParty)
      for (const { sc, s: role, code } of scenesOf(data, d)) {
        assert.equal(sc.party?.role, role, `${d.id} ${code}: the scene knows whose it is`);
        const others = ROLE_NAMES.filter((x) => x !== role);
        assert.sameMembers([...partyStart(sc, 0, reach).keys()], others, `${d.id} ${code}: everyone has a start`);
        sc.steps.forEach((st, j) => {
          // A look-ahead step moves nobody, so it lists nobody.
          if (st.lookAhead) {
            assert.isUndefined(st.party, `${d.id} step ${j}`);
            return;
          }
          assert.sameMembers(Object.keys(st.party ?? {}), others, `${d.id} ${code} ${role} step ${j}`);
        });
      }
  });

  test("no other player stands on a step's spot before you answer it, unless their spot gives nothing away", () => {
    for (const d of withParty)
      for (const { sc, k, code } of scenesOf(data, d)) {
        const results = correctResults(sc);
        const start = partyStart(sc, k, reach);
        /** Where step i's data puts each player it names: a spot of its own, or with you. Worked out
            once for each step, as placedBefore reads the steps before it many times. */
        const placedAt = sc.steps.map((st, i) => {
          const withYou = withYourSpot(st, { spot: partyWent(results[i]), zone: results[i].zone }, sceneRocksAt(sc, i, k), rock);
          return new Map(
            Object.entries(st.party ?? {}).map(([who, spot]) => [who as Role, spot === "you" ? withYou.get(who as Role) : rot(spot, k)]),
          );
        });
        /** Where the data puts a player after steps 0 to j - 1: their last spot, or their start. */
        const placedBefore = (who: Role, j: number): Point | undefined => {
          for (let i = j - 1; i >= 0; i--) if (placedAt[i].has(who)) return placedAt[i].get(who);
          return start.get(who);
        };
        sc.steps.forEach((st, j) => {
          const before = partyAfter(data, sc, k)[j],
            after = partyAfter(data, sc, k)[j + 1];
          for (const l of Object.keys(st.party ?? {})) {
            const who = l as Role,
              at = placedAt[j].get(who) ?? [0, 0];
            const where = `${d.id} ${code} step ${j}: ${who}`;
            // Once you answer, they go there, unless the next step already sends them on early.
            if (!sc.steps[j + 1]?.early?.includes(who)) assert.isTrue(nearDrawn(after.get(who), at), `${where} goes once you answer`);
            if (st.early?.includes(who)) assert.isTrue(nearDrawn(before.get(who), at), `${where} goes as soon as it is asked`);
            // A player who moves to a new spot only shows it after your answer.
            else if (!nearDrawn(placedBefore(who, j), at)) assert.isFalse(nearDrawn(before.get(who), at), `${where} waits for your answer`);
          }
        });
      }
  });

  test("the full fight: on the player each other player runs to their spots; in the run they wait for your answer", () => {
    const f = fightOf(data, "H1", "K7Q2");
    const correct = correctRoute(f);
    const youAt = (si: number, j: number) => correct.find((x) => x.si === si && x.j === j) ?? null;
    const watch = partyRoutes(f, youAt);
    const withParty = f.segs.filter((seg) => seg.scene.party).length;
    assert.isAbove(withParty, 0);
    for (const who of ROLE_NAMES.filter((x) => x !== "H1")) assert.isNotEmpty(watch.get(who), `${who} has a route`);
    assert.isEmpty(watch.get("H1") ?? [], "you run your own route");
    // A stop of the main tank's that moves them: on the player they are there at its hit.
    const mt = watch.get("MT") ?? [];
    const first = mt.find((x, i) => i > 0 && dist(x.spot, mt[i - 1].spot) > 5 && !x.pre);
    if (!first) throw new Error("the main tank never moves");
    assert.isTrue(nearDrawn(runnerAt(mt, first.hitTime, restOf(f, "MT")).at, first.spot), "on the player, there at the hit");
    // In the run with no answers yet, they never leave for it.
    const run = partyRoutes(f, youAt, () => undefined).get("MT") ?? [];
    const waiting = runnerAt(run, first.hitTime + 5, restOf(f, "MT")).at;
    assert.isFalse(nearDrawn(waiting, first.spot), "in the run, they wait for your answer");
  });

  test("no two players stand on one spot, so every mark shows", () => {
    for (const d of withParty)
      for (const { sc, k, code } of scenesOf(data, d)) {
        for (let j = 0; j <= sc.steps.length; j++) {
          // A player who goes early can pass the stack they just left: that is where they are.
          const early = sc.steps[j]?.early ?? [];
          const spots = [...partyAfter(data, sc, k)[j].entries()];
          for (let a = 0; a < spots.length; a++)
            for (let b = a + 1; b < spots.length; b++)
              if (early.includes(spots[a][0]) === early.includes(spots[b][0]))
                assert.isAtLeast(dist(spots[a][1], spots[b][1]), APART, `${d.id} ${code} after ${j}: ${spots[a][0]} and ${spots[b][0]}`);
        }
      }
  });

  test("the full fight: at a pre-position the players who go with you wait in a stack, each on their stack spot", () => {
    let seen = 0;
    for (const code of CODES) {
      const f = fightOf(data, "H1", code);
      const correct = correctRoute(f);
      const routes = partyRoutes(f, (si, j) => correct.find((x) => x.si === si && x.j === j) ?? null);
      for (const [who, route] of routes)
        for (const stop of route) {
          const pre = f.segs[stop.si]?.pre;
          if (!stop.pre || !pre || stop.j < 0) continue;
          // On one point the marks fan out, then step back to their stack spots when the
          // mechanic starts: the stack pulses. On their own stack spot, nobody moves.
          assert.deepEqual(stop.pre, stackSpot(who, pre), `${code} ${f.segs[stop.si].title}: ${who}`);
          seen++;
        }
    }
    assert.isAbove(seen, 0, "some player goes to a pre-position with you");
  });

  test("the full fight: nobody takes a mechanic's start spot before the mechanic appears", () => {
    for (const code of CODES) {
      const f = fightOf(data, "H1", code);
      const correct = correctRoute(f);
      const routes = partyRoutes(f, (si, j) => correct.find((x) => x.si === si && x.j === j) ?? null);
      f.segs.forEach((seg) => {
        for (const [l, p] of Object.entries(seg.scene.party?.start ?? {})) {
          const who = l as Role;
          // On the split arena they wait in their quadrant, which gives nothing away.
          if (seg.scene.platforms) continue;
          const route = routes.get(who) ?? [];
          // A player who is there already from the mechanic before gives nothing away.
          const before = route.filter((x) => x.hitTime <= seg.from).at(-1);
          if (before && nearDrawn(before.spot, p)) continue;
          const at = runnerAt(route, seg.from - 0.01, restOf(f, who)).at;
          assert.isFalse(nearDrawn(at, p), `${code} ${seg.title}: ${who} waits for the mechanic`);
        }
      });
    }
  });

  test("the full fight: on the split arena the others go on from where the last mechanic left them, not by its start", () => {
    for (const code of CODES) {
      const f = fightOf(data, "H1", code);
      const correct = correctRoute(f);
      const routes = partyRoutes(f, (si, j) => correct.find((x) => x.si === si && x.j === j) ?? null);
      f.segs.forEach((seg, si) => {
        if (!seg.scene.platforms || !f.segs[si - 1]?.scene.platforms) return;
        for (const [who, route] of routes) {
          const here = route.filter((x) => x.si === si);
          assert.isFalse(
            here.some((x) => x.j < 0),
            `${code} ${seg.title}: ${who} has no start stop`,
          );
          assert.isTrue(
            here.every((x) => x.straight),
            `${code} ${seg.title}: ${who} never rests in the gap`,
          );
        }
      });
    }
  });

  test("the players who stack with you stand inside the step's correct area, so they share your answer", () => {
    for (const d of withParty)
      for (const { sc, k, code } of scenesOf(data, d)) {
        const results = correctResults(sc);
        sc.steps.forEach((st, j) => {
          // A puddle drop, or a stack on a marked player, is one spot the whole party shares: its
          // area holds no ring of players.
          const marker = sc.headMark && (sc.headMark.marker ?? "stack") === "stack" && (sc.headMark.stepIndex ?? 0) === j;
          if (st.drop || marker) return;
          const r = results[j],
            stack = withYourSpot(st, { spot: partyWent(r), zone: r.zone }, sceneRocksAt(sc, j, k), rock);
          for (const [who, p] of stack) assert.isTrue(inZone(p, r.zone), `${d.id} ${code} step ${j}: ${who} in the area`);
        });
        void k;
      }
  });

  test("the players who stand with you keep 2 units from the wall and from every rock, where the area has room", () => {
    const bad = new Set<string>();
    for (const d of withParty)
      for (const { sc, k } of scenesOf(data, d)) {
        const results = correctResults(sc);
        sc.steps.forEach((st, j) => {
          const r = results[j],
            rocks = sceneRocksAt(sc, j, k);
          const near = [...withYourSpot(st, { spot: partyWent(r), zone: r.zone }, rocks, rock)].filter(
            ([, [x, y]]) => x < 2 || x > 98 || y < 2 || y > 98 || rocks.some((c) => dist([x, y], c) < rock + 2),
          );
          if (near.length) bad.add(`${d.id} step ${j}`);
        });
      }
    assert.sameMembers(
      [...bad],
      // Steps the fight's known.ts lists, where the area has no more room.
      [...(knownOf(data.id).crowded ?? [])],
    );
  });
});

// stackSpot places the players in a stack, for every fight: a few made-up areas.
const STACK: Point = [50, 50];
const SIX: Role[] = ["MT", "OT", "H2", "M1", "M2", "R1"];
/** The closest two of the spots, and of the spots and the stack's middle. */
const closest = (spots: Point[]): number => Math.min(...[STACK, ...spots].flatMap((p, i, all) => all.slice(i + 1).map((q) => dist(p, q))));
/** Each of SIX in turn in a stack at STACK, kept apart from those before them. */
function stackOf(options: Omit<StackOptions, "taken"> = {}): Point[] {
  const taken: Point[] = [];
  for (const x of SIX) taken.push(stackSpot(x, STACK, { ...options, taken }));
  return taken;
}

test("stackSpot: with no area, or room in it, each player stands on their own ring spot", () => {
  const ring = SIX.map((x) => stackSpot(x, STACK));
  assert.isAtLeast(closest(ring), FAN_APART - 1e-9, "the ring keeps every mark apart");
  assert.deepEqual(stackOf({ inside: (p) => dist(p, STACK) < 20 }), ring);
});

test("stackSpot: in a tight area every player stays inside it, apart enough that each mark shows", () => {
  // A strip 6 units wide: the plain ring (4 units out) does not fit in it.
  const strip = (p: Point): boolean => Math.abs(p[1] - STACK[1]) <= 3;
  const spots = stackOf({ inside: strip });
  assert.lengthOf(spots, SIX.length);
  for (const p of spots) assert.isTrue(strip(p), `${p} is in the strip`);
  assert.isAtLeast(closest(spots), 2.6 - 1e-9, "no two marks closer than a tight stack");
});

test("stackSpot: a player leaves the clear part of the area only when it has no room", () => {
  const area = (p: Point): boolean => dist(p, STACK) < 20,
    // Everything west of the stack is clear (off a wall, say); there is room for all six there.
    west = (p: Point): boolean => p[0] <= STACK[0];
  const spots = stackOf({ inside: area, clear: west });
  for (const p of spots) assert.isTrue(west(p) && area(p), `${p} is west, in the area`);
  assert.isAtLeast(closest(spots), FAN_APART - 1e-9, "as far apart as the drawing keeps marks");
});

test("stackSpot: an area with no room at all still gives each player a spot of their own", () => {
  const spots = stackOf({ inside: () => false });
  assert.lengthOf(spots, SIX.length);
  assert.isAtLeast(closest(spots), FAN_APART - 1e-9, "every mark shows");
  // The same stack looks the same every time.
  assert.deepEqual(stackOf({ inside: () => false }), stackOf({ inside: () => false }));
});
