// M11S's own cases of the other players: which drills draw them, where they start after Ecliptic
// Stampede, Meteorain and on the split arena, and how they move in its mechanics. The rules for
// every fight are in test/lib/partyRoute.test.ts.
import { assert, test } from "vitest";
import { M11S } from "../../../../src/data/fights/m11s";
import { REACH } from "../../../../src/data/fights/m11s/attacks";
import { DRILLS, drillById } from "../../../../src/data/fights/m11s/drills";
import { CORNER_STAND, ECL_PORTAL, ECL_START, type EclCorner } from "../../../../src/data/fights/m11s/mechanics/ecliptic";
import { LAST_TETHER_WAIT, METEOR_ROCKS } from "../../../../src/data/fights/m11s/mechanics/meteorain";
import { platformZone } from "../../../../src/data/fights/m11s/mechanics/split";
import { attackHits, dist, inZone, rot, rotOverlay, rotZone } from "../../../../src/lib/geometry";
import { partyRoutes, partyStart, youStart } from "../../../../src/lib/partyRoute";
import { buildPattern } from "../../../../src/lib/practice";
import { restOf } from "../../../../src/lib/rest";
import { correctRoute, MOVEMENT_SPEED, runnerAt } from "../../../../src/lib/route";
import { stepZone } from "../../../../src/lib/scoring";
import type { Point, Scene } from "../../../../src/types";
import { CODES } from "../../../codes";
import { buildFight } from "../../../m11s";
import { correctResults, drillsWithParty, fightOf, partyAfter, scenesOf } from "../../../party";
import { nearDrawn } from "../../../points";
import { rolesOf } from "../../../roles";

/** The drills that draw the whole party. */
const WITH_PARTY = [
  "m-gwof-invuln",
  "m-gwof",
  "m-raw-axe",
  "m-raw-scythe",
  "m-assault",
  "m-void",
  "m-void-2",
  "m-ultimate",
  "m-dance",
  "m-tornado",
  "m-orbital",
  "m-meteor-1",
  "m-meteor-2",
  "m-meteor-3",
  "m-meteor-4",
  "m-ecl-start",
  "m-ecl-towers",
  "m-ecl-two",
  "m-ecl-four",
  "m-hb",
  "m-split-line",
  "m-split-tower",
  "m-split-fire",
  "m-split-towers2",
  "m-massive",
  "m-avalanche",
];

/** Your own mark as the scene draws it before your first click, when it draws one: your tether's
    end, your head marker, or a mark of yours among its pieces. */
function drawnYou(sc: Scene): Point | undefined {
  if (sc.tethers?.you && !sc.tethers?.you.fromStep) return [sc.tethers?.you.you.x, sc.tethers?.you.you.y];
  if (sc.headMark?.you && !sc.headMark.stepIndex) return [sc.headMark.on.x, sc.headMark.on.y];
  const mark = sc.overlays.find((o) => o.t === "mark" && o.label === sc.party?.role);
  return mark?.t === "mark" ? [mark.x, mark.y] : undefined;
}

test("the drills that draw the party are the ones this slice built", () => {
  assert.sameMembers(
    drillsWithParty(M11S).map((d) => d.id),
    WITH_PARTY,
  );
});

test("the Ecliptic fireballs start you where the towers and tethers left you, not at the rest formation", () => {
  for (const d of DRILLS.filter((x) => x.id === "m-ecl-two" || x.id === "m-ecl-four"))
    for (const { sc, k, s: role, code } of scenesOf(M11S, d)) {
      const where = `${d.id} ${role} ${code}`;
      const you = youStart(sc, k, REACH),
        given = sc.party?.start?.[role];
      assert.isTrue(!!you && !!given && nearDrawn(you, rot(given, k)), `${where}: you start at ${you}, not at your own end`);
      if (!you) continue;
      const text = sc.setup.join(" ");
      const corner = /to the (NE|SE|SW|NW) corner/.exec(text)?.[1];
      if (corner)
        assert.isTrue(
          nearDrawn(you, rot(CORNER_STAND[corner.toLowerCase() as EclCorner], k)),
          `${where}: the setup puts you in the ${corner} corner`,
        );
      const wall = /along the (NORTH|SOUTH) wall/.exec(text)?.[1];
      // A marked player waits by the boss: NW of him from the north wall, NE from the south wall.
      if (wall)
        assert.isTrue(
          you[1] < 50 && (wall === "NORTH" ? you[0] < 50 : you[0] > 50),
          `${where}: the ${wall} wall's player starts at ${you}`,
        );
    }
});

test("each Meteorain set starts you where the set before left you, not at the rest formation", () => {
  // The first set comes after a quiet stretch, so it starts at rest.
  const sets = ["m-meteor-1", "m-meteor-2", "m-meteor-3", "m-meteor-4"].map((id) => drillById(id));
  /** The rock a tank's tether runs to in set 2: MT the northern one, OT the southern one. */
  const tetherRock = { 2: { MT: METEOR_ROCKS.ne, OT: METEOR_ROCKS.sw } } as const;
  /** On the line from one of the portals to `rock`: a tether's line. */
  const onTether = (p: Point, rock: Point): boolean =>
    Object.values(ECL_PORTAL).some((portal) => Math.abs(dist(portal, p) + dist(p, rock) - dist(portal, rock)) < 0.01);
  for (let i = 1; i < sets.length; i++) {
    const before = sets[i - 1],
      drill = sets[i];
    if (!before || !drill) throw new Error("a Meteorain set is missing");
    for (const role of rolesOf(M11S, drill.id))
      for (const code of CODES) {
        const next = buildPattern(drill, role, code),
          you = youStart(next.scene, next.quarterTurns, REACH),
          where = `${drill.id} ${role} ${code}: you start at ${you}`;
        assert.isTrue(!!you && !!next.scene.party?.start?.[role], `${where}, not at a start of your own`);
        if (!you) continue;
        // A tank's tether before was random: the drill rolls its own, so you start on its line.
        // After the third tether, a tank waits in max melee for the last one (LAST_TETHER_WAIT).
        if ((role === "MT" || role === "OT") && i === 3) {
          assert.deepEqual(you, LAST_TETHER_WAIT[role], `${where}, not where a tank waits for the last tether`);
          continue;
        }
        if ((role === "MT" || role === "OT") && i > 1) {
          assert.isTrue(onTether(you, tetherRock[2][role]), `${where}, not on your tether of ${before.id}`);
          continue;
        }
        const last = buildPattern(before, role, code),
          results = correctResults(last.scene);
        assert.isTrue(
          inZone(you, rotZone(results[results.length - 1].zone, last.quarterTurns)),
          `${where}, not where ${before.id} left you`,
        );
      }
  }
});

test("on the split arena everyone starts on a platform, you on the one your setup names", () => {
  const onPlatform = (p: Point): boolean => inZone(p, platformZone("west")) || inZone(p, platformZone("east"));
  for (const d of DRILLS)
    for (const { sc, k, s: role, code } of scenesOf(M11S, d)) {
      // A scene that splits the arena on a later step (Flatliner) starts on the whole arena.
      if (!sc.platforms || sc.platforms.splitAfter != null) continue;
      const where = `${d.id} ${role} ${code}`;
      const you = youStart(sc, k, REACH);
      if (!you) {
        assert.fail(`${where}: the scene draws the party`);
        continue;
      }
      for (const [who, p] of [...partyStart(sc, k, REACH), [role, you] as const])
        assert.isTrue(onPlatform(p), `${where}: ${who} starts at ${p}, off both platforms`);
      // Where the scene draws your mark itself, your start is that mark.
      const drawn = drawnYou(sc);
      if (drawn) assert.isTrue(nearDrawn(you, rot(drawn, k)), `${where}: you start at ${you}, your mark is at ${drawn}`);
      const text = sc.setup.join(" ");
      const side = /on the (west|east) platform/.exec(text)?.[1];
      if (side === "west" || side === "east")
        assert.isTrue(inZone(you, platformZone(side)), `${where}: the setup puts you on the ${side} platform`);
      const end = /knocked to the (north|south) end/.exec(text)?.[1];
      if (end) assert.isTrue(end === "north" ? you[1] < 50 : you[1] > 50, `${where}: the setup puts you at the ${end} end`);
      // Your start never gives the first answer away.
      const first = stepZone(sc.steps[0], []);
      if (first) assert.isFalse(inZone(you, first), `${where}: you start in the first step's answer`);
    }
});

test("the full fight: a tank leaves for their Meteorain tether only once it shows, on the player and in the run", () => {
  let checked = 0;
  for (const role of ["H1", "M2", "R1"] as const)
    for (const code of CODES) {
      const f = fightOf(M11S, role, code);
      const correct = correctRoute(f);
      const youAt = (si: number, j: number) => correct.find((x) => x.si === si && x.stepIndex === j) ?? null;
      // On the player, and in a run where you answer each step as soon as its mechanic appears.
      for (const routes of [partyRoutes(f, youAt), partyRoutes(f, youAt, (si) => f.segs[si].from)])
        f.segs.forEach((seg) => {
          if (!seg.tethers) return;
          for (const line of seg.scene.tethers?.take?.lines ?? []) {
            const route = routes.get(line.by) ?? [];
            const at = (t: number) => runnerAt(route, t, restOf(f, line.by)).at;
            const name = `${role} ${code} ${seg.title}: ${line.by}`;
            // A tank with a spot to wait at (the last tethers) may still be on the way there.
            const wait = seg.partyPre?.includes(line.by) ? seg.scene.party?.start?.[line.by] : undefined;
            const before = at(seg.tethers.from - 1),
              now = at(seg.tethers.from);
            if (wait)
              assert.isBelow(dist(before, now) + dist(now, wait) - dist(before, wait), 0.01, `${name} goes only to where they wait`);
            else assert.isBelow(dist(before, now), 0.01, `${name} waits for the tether`);
            assert.isAbove(dist(at(seg.tethers.from), at(seg.tethers.until - 0.1)), 1, `${name} then walks to it`);
            checked++;
          }
        });
    }
  assert.isAbove(checked, 0);
});

test("the full fight: M2 walks from Massive Meteor's stack to their Arcadion Avalanche tower, there by its hit", () => {
  // The owner's link: /watch/5HKP?t=456.5, played as H1.
  const f = buildFight("H1", "5HKP");
  const correct = correctRoute(f);
  const m2 = partyRoutes(f, (si, j) => correct.find((x) => x.si === si && x.stepIndex === j) ?? null).get("M2") ?? [];
  const si = f.segs.findIndex((seg) => seg.title === "Arcadion Avalanche"),
    tower = m2.find((x) => x.si === si && x.stepIndex === 0);
  if (!tower) throw new Error("M2 has no Arcadion Avalanche tower");
  const rest = restOf(f, "M2"),
    frame = 1 / 60;
  for (let t = f.segs[si].from; t + frame < tower.hitTime; t += frame)
    assert.isAtMost(
      dist(runnerAt(m2, t, rest).at, runnerAt(m2, t + frame, rest).at),
      MOVEMENT_SPEED * frame + 1e-6,
      `at ${t.toFixed(2)} s`,
    );
  assert.isTrue(nearDrawn(runnerAt(m2, tower.hitTime, rest).at, tower.spot), "on the tower at its hit");
});

test("after each weapon, nobody stands in the sword's cross, the axe's hit or the scythe's donut", () => {
  for (const d of DRILLS.filter((x) => ["m-assault", "m-void", "m-ultimate"].includes(x.id)))
    for (const { sc, k, code } of scenesOf(M11S, d)) {
      sc.steps.forEach((st, j) => {
        const reveal = st.reveal ?? [],
          kind = st.answer[0].split(",")[0];
        // The attacks everyone dodges: the cross (the reveal less its two Line Stacks), or the weapon's first piece.
        const dodge = kind === "Sword" ? reveal.slice(0, -2) : kind === "Axe" || kind === "Scythe" ? reveal.slice(0, 1) : [];
        for (const [who, p] of partyAfter(M11S, sc, k)[j + 1])
          for (const o of dodge) assert.isFalse(attackHits(rotOverlay(o, k), p), `${d.id} ${code} step ${j} (${kind}): ${who}`);
      });
    }
});

test("the full fight: in Ecliptic Stampede's puddles, the others take their corners only once you answer", () => {
  for (const role of ["H1", "H2"] as const) {
    const fights = CODES.map((code) => fightOf(M11S, role, code));
    const f = fights.find((x) => x.segs.some((seg) => seg.drills[0] === "m-ecl-start"));
    if (!f) throw new Error("no fight with Ecliptic Stampede's puddles");
    const si = f.segs.findIndex((seg) => seg.drills[0] === "m-ecl-start");
    const seg = f.segs[si];
    const correct = correctRoute(f);
    // In the run you have answered every mechanic before this one, and not its first step yet.
    const answeredTime = (i: number, j: number): number | undefined => (i < si ? f.segs[i].due[j] : undefined);
    const routes = partyRoutes(f, (i, j) => correct.find((x) => x.si === i && x.stepIndex === j) ?? null, answeredTime);
    for (const who of (["H1", "H2", "R1", "R2"] as const).filter((x) => x !== role)) {
      const at = runnerAt(routes.get(who) ?? [], seg.due[0] + 5, restOf(f, who)).at;
      assert.isAbove(dist(at, rot(ECL_START[who], seg.quarterTurns)), 9, `${role}: ${who} waits off their corner`);
    }
  }
});
