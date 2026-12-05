import { assert, test } from "vitest";
import { M11S } from "../../src/data/fights/m11s";
import { COMET_R, REACH } from "../../src/data/fights/m11s/attacks";
import { DRILLS } from "../../src/data/fights/m11s/drills";
import { CORNER_STAND, ECL_PORTAL, ECL_START, type EclCorner } from "../../src/data/fights/m11s/mechanics/ecliptic";
import { LAST_TETHER_WAIT, METEOR_ROCKS } from "../../src/data/fights/m11s/mechanics/meteorain";
import { platformZone } from "../../src/data/fights/m11s/mechanics/split";
import { attackHits, dist, inZone, rot, rotOverlay, rotZone, stepZone, zoneCenter } from "../../src/lib/geometry";
import { SLOT_NAMES } from "../../src/lib/party";
import { partyNow, partyRoutes, partyStart, partyWent, rocksAt, withYouAt, youStart } from "../../src/lib/partyRoute";
import { buildPattern, changes } from "../../src/lib/practice";
import { restOf } from "../../src/lib/rest";
import { correctRoute, MOVEMENT_SPEED, runnerAt } from "../../src/lib/route";
import type { Drill, Fight, Point, Scene, SlotName, StepResult } from "../../src/types";
import { CODES } from "../codes";
import { buildFight } from "../m11s";
import { slotsOf } from "../slots";

/** The drills that draw the whole party so far. Each slice of issue #217 adds its mechanics. */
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

/** A drill's scenes, built once for the whole file: the tests only read them. */
const scenes = new Map<string, Array<{ sc: Scene; k: number; s: SlotName; code: string }>>();
/** Every scene a drill builds for these codes and each slot that plays it. A drill with no random
    part, variant or turn builds the same scene from every code, so it builds one. */
function scenesOf(d: Drill): Array<{ sc: Scene; k: number; s: SlotName; code: string }> {
  const built =
    scenes.get(d.id) ??
    slotsOf(M11S, d.id).flatMap((s) =>
      (changes(d) ? CODES : CODES.slice(0, 1)).map((code) => {
        const { scene, quarterTurns } = buildPattern(d, s, code);
        return { sc: scene, k: quarterTurns, s, code };
      }),
    );
  scenes.set(d.id, built);
  return built;
}

/** Each full fight, built once for the whole file. */
const fights = new Map<string, Fight>();
const fightOf = (s: SlotName, code: string): Fight => {
  const f = fights.get(`${s} ${code}`) ?? buildFight(s, code);
  fights.set(`${s} ${code}`, f);
  return f;
};

/** The correct answers of a scene, one step at a time. */
function correctResults(sc: Scene): StepResult[] {
  const results: StepResult[] = [];
  for (const st of sc.steps) {
    const z = stepZone(st, results);
    if (!z) throw new Error("a step has no zone");
    const p = zoneCenter(z);
    results.push({ p, correct: true, z, drop: st.drop ? p : null });
  }
  return results;
}

/** Where the other players stand on a scene after each number of correct answers, 0 to all
    (partyNow), worked out once for the whole file: several tests read them. */
const standings = new WeakMap<Scene, Map<SlotName, Point>[]>();
function partyAfter(sc: Scene, k: number): Map<SlotName, Point>[] {
  const known = standings.get(sc);
  if (known) return known;
  const results = correctResults(sc),
    each = Array.from({ length: sc.steps.length + 1 }, (_x, j) => partyNow(sc, k, results.slice(0, j), REACH, COMET_R));
  standings.set(sc, each);
  return each;
}

const near = (a: Point | undefined, b: Point): boolean => a != null && dist(a, b) < 0.01;

test("the drills that draw the party are the ones this slice built", () => {
  const drawn = DRILLS.filter((d) => buildPattern(d, slotsOf(M11S, d.id)[0], "K7Q2").scene.party).map((d) => d.id);
  assert.sameMembers(drawn, WITH_PARTY);
});

test("every step of a drill with the party has a spot for every other player", () => {
  for (const d of DRILLS.filter((x) => WITH_PARTY.includes(x.id)))
    for (const { sc, s, code } of scenesOf(d)) {
      assert.equal(sc.party?.slot, s, `${d.id} ${code}: the scene knows whose it is`);
      const others = SLOT_NAMES.filter((x) => x !== s);
      assert.sameMembers([...partyStart(sc, 0, REACH).keys()], others, `${d.id} ${code}: everyone has a start`);
      sc.steps.forEach((st, j) => {
        // A look-ahead step moves nobody, so it lists nobody.
        if (st.lookAhead) {
          assert.isUndefined(st.party, `${d.id} step ${j}`);
          return;
        }
        assert.sameMembers(Object.keys(st.party ?? {}), others, `${d.id} ${code} ${s} step ${j}`);
      });
    }
});

test("no other player stands on a step's spot before you answer it, unless their spot gives nothing away", () => {
  for (const d of DRILLS.filter((x) => WITH_PARTY.includes(x.id)))
    for (const { sc, k, code } of scenesOf(d)) {
      const results = correctResults(sc);
      const start = partyStart(sc, k, REACH);
      /** Where step i's data puts each player it names: a spot of its own, or with you. Worked out
          once for each step, as placedBefore reads the steps before it many times. */
      const placedAt = sc.steps.map((st, i) => {
        const withYou = withYouAt(st, { p: partyWent(results[i]), z: results[i].z }, rocksAt(sc, i, k), COMET_R);
        return new Map(
          Object.entries(st.party ?? {}).map(([who, spot]) => [
            who as SlotName,
            spot === "you" ? withYou.get(who as SlotName) : rot(spot, k),
          ]),
        );
      });
      /** Where the data puts a player after steps 0 to j - 1: their last spot, or their start. */
      const placedBefore = (who: SlotName, j: number): Point | undefined => {
        for (let i = j - 1; i >= 0; i--) if (placedAt[i].has(who)) return placedAt[i].get(who);
        return start.get(who);
      };
      sc.steps.forEach((st, j) => {
        const before = partyAfter(sc, k)[j],
          after = partyAfter(sc, k)[j + 1];
        for (const l of Object.keys(st.party ?? {})) {
          const who = l as SlotName,
            at = placedAt[j].get(who) ?? [0, 0];
          const where = `${d.id} ${code} step ${j}: ${who}`;
          // Once you answer, they go there, unless the next step already sends them on early.
          if (!sc.steps[j + 1]?.early?.includes(who)) assert.isTrue(near(after.get(who), at), `${where} goes once you answer`);
          if (st.early?.includes(who)) assert.isTrue(near(before.get(who), at), `${where} goes as soon as it is asked`);
          // A player who moves to a new spot only shows it after your answer.
          else if (!near(placedBefore(who, j), at)) assert.isFalse(near(before.get(who), at), `${where} waits for your answer`);
        }
      });
    }
});

/** Your own mark as the scene draws it before your first click, when it draws one: your tether's
    end, your head marker, or a mark of yours among its pieces. */
function drawnYou(sc: Scene): Point | undefined {
  if (sc.tether && !sc.tether.from) return [sc.tether.you.x, sc.tether.you.y];
  if (sc.headMark?.you && !sc.headMark.at) return [sc.headMark.on.x, sc.headMark.on.y];
  const mark = sc.overlays.find((o) => o.t === "mark" && o.label === sc.party?.slot);
  return mark?.t === "mark" ? [mark.x, mark.y] : undefined;
}

test("the Ecliptic fireballs start you where the towers and tethers left you, not at the rest formation", () => {
  for (const d of DRILLS.filter((x) => x.id === "m-ecl-two" || x.id === "m-ecl-four"))
    for (const { sc, k, s, code } of scenesOf(d)) {
      const where = `${d.id} ${s} ${code}`;
      const you = youStart(sc, k, REACH),
        given = sc.party?.start?.[s];
      assert.isTrue(!!you && !!given && near(you, rot(given, k)), `${where}: you start at ${you}, not at your own end`);
      if (!you) continue;
      const text = sc.setup.join(" ");
      const corner = /to the (NE|SE|SW|NW) corner/.exec(text)?.[1];
      if (corner)
        assert.isTrue(
          near(you, rot(CORNER_STAND[corner.toLowerCase() as EclCorner], k)),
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
  const sets = ["m-meteor-1", "m-meteor-2", "m-meteor-3", "m-meteor-4"].map((id) => DRILLS.find((d) => d.id === id));
  /** The rock a tank's tether runs to in set 2: MT the northern one, OT the southern one. */
  const tetherRock = { 2: { MT: METEOR_ROCKS.ne, OT: METEOR_ROCKS.sw } } as const;
  /** On the line from one of the portals to `rock`: a tether's line. */
  const onTether = (p: Point, rock: Point): boolean =>
    Object.values(ECL_PORTAL).some((portal) => Math.abs(dist(portal, p) + dist(p, rock) - dist(portal, rock)) < 0.01);
  for (let i = 1; i < sets.length; i++) {
    const before = sets[i - 1],
      drill = sets[i];
    if (!before || !drill) throw new Error("a Meteorain set is missing");
    for (const s of slotsOf(M11S, drill.id))
      for (const code of CODES) {
        const next = buildPattern(drill, s, code),
          you = youStart(next.scene, next.quarterTurns, REACH),
          where = `${drill.id} ${s} ${code}: you start at ${you}`;
        assert.isTrue(!!you && !!next.scene.party?.start?.[s], `${where}, not at a start of your own`);
        if (!you) continue;
        // A tank's tether before was random: the drill rolls its own, so you start on its line.
        // After the third tether, a tank waits in max melee for the last one (LAST_TETHER_WAIT).
        if ((s === "MT" || s === "OT") && i === 3) {
          assert.deepEqual(you, LAST_TETHER_WAIT[s], `${where}, not where a tank waits for the last tether`);
          continue;
        }
        if ((s === "MT" || s === "OT") && i > 1) {
          assert.isTrue(onTether(you, tetherRock[2][s]), `${where}, not on your tether of ${before.id}`);
          continue;
        }
        const last = buildPattern(before, s, code),
          results = correctResults(last.scene);
        assert.isTrue(inZone(you, rotZone(results[results.length - 1].z, last.quarterTurns)), `${where}, not where ${before.id} left you`);
      }
  }
});

test("on the split arena everyone starts on a platform, you on the one your setup names", () => {
  const onPlatform = (p: Point): boolean => inZone(p, platformZone("west")) || inZone(p, platformZone("east"));
  for (const d of DRILLS)
    for (const { sc, k, s, code } of scenesOf(d)) {
      // A scene that splits the arena on a later step (Flatliner) starts on the whole arena.
      if (!sc.platforms || sc.platforms.splitAfter != null) continue;
      const where = `${d.id} ${s} ${code}`;
      const you = youStart(sc, k, REACH);
      if (!you) {
        assert.fail(`${where}: the scene draws the party`);
        continue;
      }
      for (const [who, p] of [...partyStart(sc, k, REACH), [s, you] as const])
        assert.isTrue(onPlatform(p), `${where}: ${who} starts at ${p}, off both platforms`);
      // Where the scene draws your mark itself, your start is that mark.
      const drawn = drawnYou(sc);
      if (drawn) assert.isTrue(near(you, rot(drawn, k)), `${where}: you start at ${you}, your mark is at ${drawn}`);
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

test("Pressure: on the player each other player runs to their spots; in the run they wait for your answer", () => {
  const f = buildFight("H1", "K7Q2");
  const correct = correctRoute(f);
  const youAt = (si: number, j: number) => correct.find((x) => x.si === si && x.j === j) ?? null;
  const watch = partyRoutes(f, youAt);
  const withParty = f.segs.filter((seg) => seg.scene.party).length;
  assert.isAbove(withParty, 0);
  for (const who of SLOT_NAMES.filter((x) => x !== "H1")) assert.isNotEmpty(watch.get(who), `${who} has a route`);
  assert.isEmpty(watch.get("H1") ?? [], "you run your own route");
  // A stop of the main tank's that moves them: on the player they are there at its hit.
  const mt = watch.get("MT") ?? [];
  const first = mt.find((x, i) => i > 0 && dist(x.p, mt[i - 1].p) > 5 && !x.pre);
  if (!first) throw new Error("the main tank never moves");
  assert.isTrue(near(runnerAt(mt, first.hitAt, restOf(f, "MT")).at, first.p), "on the player, there at the hit");
  // In the run with no answers yet, they never leave for it.
  const run = partyRoutes(f, youAt, () => undefined).get("MT") ?? [];
  const waiting = runnerAt(run, first.hitAt + 5, restOf(f, "MT")).at;
  assert.isFalse(near(waiting, first.p), "in the run, they wait for your answer");
});

/** How close two marks may stand: closer, one hides the other. A mark is 4.8 units across; in a
    tight area (a rock's shadow, a puddle spot) the players stand 2.6 apart, and both marks show. */
const APART = 2.5;

test("no two players stand on one spot, so every mark shows", () => {
  for (const d of DRILLS.filter((x) => WITH_PARTY.includes(x.id)))
    for (const { sc, k, code } of scenesOf(d)) {
      for (let j = 0; j <= sc.steps.length; j++) {
        // A player who goes early can pass the stack they just left: that is where they are.
        const early = sc.steps[j]?.early ?? [];
        const spots = [...partyAfter(sc, k)[j].entries()];
        for (let a = 0; a < spots.length; a++)
          for (let b = a + 1; b < spots.length; b++)
            if (early.includes(spots[a][0]) === early.includes(spots[b][0]))
              assert.isAtLeast(dist(spots[a][1], spots[b][1]), APART, `${d.id} ${code} after ${j}: ${spots[a][0]} and ${spots[b][0]}`);
      }
    }
});

test("Pressure: nobody takes a mechanic's start spot before the mechanic appears", () => {
  for (const code of CODES) {
    const f = fightOf("H1", code);
    const correct = correctRoute(f);
    const routes = partyRoutes(f, (si, j) => correct.find((x) => x.si === si && x.j === j) ?? null);
    f.segs.forEach((seg) => {
      for (const [l, p] of Object.entries(seg.scene.party?.start ?? {})) {
        const who = l as SlotName;
        // On the split arena they wait in their quadrant, which gives nothing away.
        if (seg.scene.platforms) continue;
        const route = routes.get(who) ?? [];
        // A player who is there already from the mechanic before gives nothing away.
        const before = route.filter((x) => x.hitAt <= seg.from).at(-1);
        if (before && near(before.p, p)) continue;
        const at = runnerAt(route, seg.from - 0.01, restOf(f, who)).at;
        assert.isFalse(near(at, p), `${code} ${seg.title}: ${who} waits for the mechanic`);
      }
    });
  }
});

test("Pressure: a tank leaves for their Meteorain tether only once it shows, on the player and in the run", () => {
  let checked = 0;
  for (const slot of ["H1", "M2", "R1"] as const)
    for (const code of CODES) {
      const f = fightOf(slot, code);
      const correct = correctRoute(f);
      const youAt = (si: number, j: number) => correct.find((x) => x.si === si && x.j === j) ?? null;
      // On the player, and in a run where you answer each step as soon as its mechanic appears.
      for (const routes of [partyRoutes(f, youAt), partyRoutes(f, youAt, (si) => f.segs[si].from)])
        f.segs.forEach((seg) => {
          if (!seg.tethers) return;
          for (const line of seg.scene.takeTethers?.lines ?? []) {
            const route = routes.get(line.by) ?? [];
            const at = (t: number) => runnerAt(route, t, restOf(f, line.by)).at;
            const name = `${slot} ${code} ${seg.title}: ${line.by}`;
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

test("Pressure: on the split arena the others go on from where the last mechanic left them, not by its start", () => {
  for (const code of CODES) {
    const f = fightOf("H1", code);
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

test("Pressure: M2 walks from Massive Meteor's stack to their Arcadion Avalanche tower, there by its hit", () => {
  // The owner's link: /pressure/5HKP?t=456.5, played as H1.
  const f = buildFight("H1", "5HKP");
  const correct = correctRoute(f);
  const m2 = partyRoutes(f, (si, j) => correct.find((x) => x.si === si && x.j === j) ?? null).get("M2") ?? [];
  const si = f.segs.findIndex((seg) => seg.title === "Arcadion Avalanche"),
    tower = m2.find((x) => x.si === si && x.j === 0);
  if (!tower) throw new Error("M2 has no Arcadion Avalanche tower");
  const rest = restOf(f, "M2"),
    frame = 1 / 60;
  for (let t = f.segs[si].from; t + frame < tower.hitAt; t += frame)
    assert.isAtMost(
      dist(runnerAt(m2, t, rest).at, runnerAt(m2, t + frame, rest).at),
      MOVEMENT_SPEED * frame + 1e-6,
      `at ${t.toFixed(2)} s`,
    );
  assert.isTrue(near(runnerAt(m2, tower.hitAt, rest).at, tower.p), "on the tower at its hit");
});

test("the players who stack with you stand inside the step's correct area, so they share your answer", () => {
  for (const d of DRILLS.filter((x) => WITH_PARTY.includes(x.id)))
    for (const { sc, k, code } of scenesOf(d)) {
      const results = correctResults(sc);
      sc.steps.forEach((st, j) => {
        // A puddle drop, or a stack on a marked player, is one spot the whole party shares: its
        // area holds no ring of players.
        const marker = sc.headMark && (sc.headMark.marker ?? "stack") === "stack" && (sc.headMark.at ?? 0) === j;
        if (st.drop || marker) return;
        const r = results[j],
          stack = withYouAt(st, { p: partyWent(r), z: r.z }, rocksAt(sc, j, k), COMET_R);
        for (const [who, p] of stack) assert.isTrue(inZone(p, r.z), `${d.id} ${code} step ${j}: ${who} in the area`);
      });
      void k;
    }
});

test("the players who stand with you keep 2 units from the wall and from every rock, where the area has room", () => {
  const bad = new Set<string>();
  for (const d of DRILLS.filter((x) => WITH_PARTY.includes(x.id)))
    for (const { sc, k } of scenesOf(d)) {
      const results = correctResults(sc);
      sc.steps.forEach((st, j) => {
        const r = results[j],
          rocks = rocksAt(sc, j, k);
        const near = [...withYouAt(st, { p: partyWent(r), z: r.z }, rocks, COMET_R)].filter(
          ([, [x, y]]) => x < 2 || x > 98 || y < 2 || y > 98 || rocks.some((c) => dist([x, y], c) < COMET_R + 2),
        );
        if (near.length) bad.add(`${d.id} step ${j}`);
      });
    }
  // Triple Tyrannhilation: the last rock's shadow, in the SW corner, has no room for seven marks
  // off the wall and the rock, so some stand closer, still hidden (owner, December 1: a pile there
  // is fine).
  assert.sameMembers([...bad], ["m-meteor-4 step 1", "m-meteor-4 step 2", "m-meteor-4 step 3"]);
});

test("after each weapon, nobody stands in the sword's cross, the axe's hit or the scythe's donut", () => {
  for (const d of DRILLS.filter((x) => ["m-assault", "m-void", "m-ultimate"].includes(x.id)))
    for (const { sc, k, code } of scenesOf(d)) {
      sc.steps.forEach((st, j) => {
        const reveal = st.reveal ?? [],
          kind = st.a[0].split(",")[0];
        // The attacks everyone dodges: the cross (the reveal less its two Line Stacks), or the weapon's first piece.
        const dodge = kind === "Sword" ? reveal.slice(0, -2) : kind === "Axe" || kind === "Scythe" ? reveal.slice(0, 1) : [];
        for (const [who, p] of partyAfter(sc, k)[j + 1])
          for (const o of dodge) assert.isFalse(attackHits(rotOverlay(o, k), p), `${d.id} ${code} step ${j} (${kind}): ${who}`);
      });
    }
});

test("Pressure: in Ecliptic Stampede's puddles, the others take their corners only once you answer", () => {
  for (const s of ["H1", "H2"] as const) {
    const fights = CODES.map((code) => fightOf(s, code));
    const f = fights.find((x) => x.segs.some((seg) => seg.drills[0] === "m-ecl-start"));
    if (!f) throw new Error("no fight with Ecliptic Stampede's puddles");
    const si = f.segs.findIndex((seg) => seg.drills[0] === "m-ecl-start");
    const seg = f.segs[si];
    const correct = correctRoute(f);
    // In the run you have answered every mechanic before this one, and not its first step yet.
    const answeredAt = (i: number, j: number): number | undefined => (i < si ? f.segs[i].due[j] : undefined);
    const routes = partyRoutes(f, (i, j) => correct.find((x) => x.si === i && x.j === j) ?? null, answeredAt);
    for (const who of (["H1", "H2", "R1", "R2"] as const).filter((x) => x !== s)) {
      const at = runnerAt(routes.get(who) ?? [], seg.due[0] + 5, restOf(f, who)).at;
      assert.isAbove(dist(at, rot(ECL_START[who], seg.quarterTurns)), 9, `${s}: ${who} waits off their corner`);
    }
  }
});
