// Meteorain's Fatality tethers: the MT takes the tether to the northern rock and the OT the
// southern one, wherever the portals are, and each tank stands on their own tether clear of the
// party, the rocks and the boss (the owner, 2026-12-04).
import { assert, test } from "vitest";
import { HITBOX, meteorHit, rockExplosion } from "../../../../src/data/fights/m11s/attacks";
import { LAST_TETHER_WAIT, lineThrough, METEOR_ROCKS } from "../../../../src/data/fights/m11s/mechanics/meteorain";
import { TANK_CLEAR } from "../../../../src/data/fights/m11s/mechanics/meteorain/plan";
import { setTethers } from "../../../../src/data/fights/m11s/mechanics/meteorain/scenes";
import { cactbot } from "../../../../src/data/fights/m11s/sources";
import { newFightState, partyRoutesOf } from "../../../../src/lib/fight";
import { attackHits, dist, takeTetherEnd } from "../../../../src/lib/geometry";
import { restOf } from "../../../../src/lib/rest";
import { correctRoute, runnerAt } from "../../../../src/lib/route";
import type { Fight, Overlay, Point, Role, TakeTether } from "../../../../src/types";
import { eachOf, everyPattern } from "../../../codes";
import { buildFight } from "../../../m11s";

const R = METEOR_ROCKS;
/** For each set: its two rocks (north, then south), its Line Stack, its meteors as they land, the
    rocks that explode then, and the rocks that stay whole. */
const SETS = {
  2: { rocks: [R.ne, R.sw], stack: 45, drops: [R.nw, R.sw2], blasts: [R.ne], whole: [R.sw] },
  3: { rocks: [R.nw, R.sw2], stack: 315, drops: [R.sw3, R.ne2], blasts: [R.ne, R.nw], whole: [R.sw, R.sw2] },
  4: { rocks: [R.ne2, R.sw3], stack: 45, drops: [], blasts: [R.nw, R.ne2], whole: [R.sw, R.sw2, R.sw3] },
} as const;
/** The pairs of portals a set's tethers can come from: two different cardinals of four, in order. */
const PORTAL_PAIRS = 12;
/** For each set, one code for each way its tethers can come (setTethers). */
const TETHER_CODES = {
  2: everyPattern(PORTAL_PAIRS, () => setTethers(2)),
  3: everyPattern(PORTAL_PAIRS, () => setTethers(3)),
  4: everyPattern(PORTAL_PAIRS, () => setTethers(4)),
} as const;

test("the MT takes the tether to the northern rock and the OT the southern one, from any portal", () => {
  for (const set of [2, 3, 4] as const) {
    const portals = new Set<string>();
    eachOf(TETHER_CODES[set], () => {
      const t = setTethers(set);
      assert.deepEqual(t.lines.MT.rock, SETS[set].rocks[0], `set ${set}: MT's rock`);
      assert.deepEqual(t.lines.OT.rock, SETS[set].rocks[1], `set ${set}: OT's rock`);
      portals.add(`${t.lines.MT.portal} ${t.lines.OT.portal}`);
    });
    assert.equal(portals.size, PORTAL_PAIRS, `set ${set}: every pair of portals comes up`);
  }
});

test("each tank stands on their own tether, clear of the Line Stack, the meteors, the rocks and the boss", () => {
  for (const set of [2, 3, 4] as const) {
    const s = SETS[set];
    const attacks: Overlay[] = [lineThrough(s.stack), ...s.drops.map(meteorHit), ...s.blasts.map(rockExplosion)];
    eachOf(TETHER_CODES[set], () => {
      const t = setTethers(set);
      for (const take of t.takes) {
        const tank = take.by as "MT" | "OT",
          at: Point = t.tanks[tank],
          name = `set ${set}: ${tank} at ${at}`;
        assert.deepEqual(takeTetherEnd(take, at), at, `${name} stands on their tether`);
        for (const a of attacks) assert.isFalse(attackHits(a, at), `${name} is clear of ${JSON.stringify(a)}`);
        for (const rock of s.whole) assert.isAtLeast(dist(at, rock), 6, `${name} keeps room from the rock at ${rock}`);
        assert.isAtLeast(dist(at, [50, 50]), HITBOX + TANK_CLEAR, `${name} is out from under the boss`);
      }
    });
  }
});

/** The wall a portal is on. */
const wallOf = (t: TakeTether): string => (t.portal.y < 20 ? "N" : t.portal.y > 80 ? "S" : t.portal.x < 20 ? "W" : "E");
/** The pairs of walls a tank's third and last tethers can come from: four each. */
const WALL_PAIRS = 16;
/** A tank's own tether in one mechanic of the fight. */
const tetherIn = (f: Fight, title: string, role: Role): TakeTether | undefined =>
  f.segs.find((seg) => seg.title === title)?.scene.tethers?.take?.lines.find((l) => l.by === role);
/** The walls of a tank's third and last tethers in the fight from code. */
const wallsOf = (role: Role, code: string): string => {
  const f = buildFight(role, code),
    was = tetherIn(f, "Meteorain: Third Set", role),
    last = tetherIn(f, "Meteorain: Last Line Stack", role);
  if (!was || !last) throw new Error("missing tethers");
  return `${wallOf(was)} ${wallOf(last)}`;
};

test("between the third and last tethers each tank waits in max melee, and takes the last tether before it hits", () => {
  const third = cactbot("Foregone Fatality", 2),
    shows = cactbot("Explosion", 4),
    hit = cactbot("Foregone Fatality", 3);
  for (const role of ["MT", "OT"] as const) {
    const other = role === "MT" ? "OT" : "MT";
    // One fight for each pair of walls; everyPattern fails unless it finds all of them.
    for (const code of everyPattern(WALL_PAIRS, (c) => wallsOf(role, c))) {
      const f = buildFight(role, code),
        tethersOf = (title: string) => f.segs.find((seg) => seg.title === title)?.scene.tethers?.take?.lines ?? [];
      const name = `${role} ${code}, third tether and last: ${wallsOf(role, code)}`;
      const state = newFightState("watch", f, { paused: true }),
        you = correctRoute(f),
        them = partyRoutesOf(state).get(other) ?? [],
        at = (who: "MT" | "OT", t: number): Point =>
          who === role ? runnerAt(you, t, restOf(f, role)).at : runnerAt(them, t, restOf(f, other)).at;
      for (const who of [role, other] as const) {
        // Each tank is still on its third tether as it hits, then waits by the boss until the last
        // tethers show, out of the NW rock, which explodes then.
        const third3 = tethersOf("Meteorain: Third Set").find((l) => l.by === who);
        if (third3) assert.deepEqual(takeTetherEnd(third3, at(who, third)), at(who, third), `${name}: ${who} holds the third tether`);
        assert.isAtMost(dist(at(who, shows), LAST_TETHER_WAIT[who]), 0.5, `${name}: ${who} waits in max melee`);
        assert.isFalse(attackHits(rockExplosion(METEOR_ROCKS.nw), at(who, shows)), `${name}: ${who} is clear of the NW rock`);
        // Just before the last tethers hit, each tank stands on theirs.
        const lastLine = tethersOf("Meteorain: Last Line Stack").find((l) => l.by === who);
        if (!lastLine) throw new Error("missing the last tether");
        const p = at(who, hit - 0.01);
        assert.deepEqual(takeTetherEnd(lastLine, p), p, `${name}: ${who} is on the last tether as it hits`);
      }
    }
  }
});

test("a tank waiting for the last tether stands in no last tether's path", () => {
  eachOf(TETHER_CODES[4], () => {
    for (const take of setTethers(4).takes)
      for (const tank of ["MT", "OT"] as const)
        assert.deepEqual(takeTetherEnd(take, LAST_TETHER_WAIT[tank]), take.rock, `${tank} waits clear of ${take.by}'s tether`);
  });
});
