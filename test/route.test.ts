import { assert, test } from "vitest";
import { rockExplosion } from "../src/data/fights/m11s/attacks";
import { METEOR_ROCKS } from "../src/data/fights/m11s/drills";
import { RANDOM } from "../src/data/fights/m11s/fight";
import { cactbot } from "../src/data/fights/m11s/sources";
import { restOf } from "../src/data/rest";
import {
  clickRoute,
  correctRoute,
  LOOK,
  MOVEMENT_SPEED,
  REACT,
  REST_GAP,
  runnerAt,
  type Stop,
  THROW_TIME,
  thrownTo,
} from "../src/data/route";
import { attackHits, inZone, rotZone } from "../src/geometry";
import { partyOf, READY_SLOTS } from "../src/party";
import type { Point, StepResult } from "../src/types";
import { newCode } from "../src/util";
import { buildFight, MANY_FIGHTS_TIMEOUT } from "./m11s";

const SLOTS = READY_SLOTS;
const dist = (a: Point, b: Point): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
const near = (a: Point, b: Point): boolean => dist(a, b) < 1e-6;
/** A fixed rest spot, for the routes made up here. */
const START: Point = [50, 60];

test("the correct route has one stop for every step of the fight, in time order", () => {
  for (const s of SLOTS)
    for (let i = 0; i < 20; i++) {
      const f = buildFight(s, newCode(), RANDOM),
        route = correctRoute(f);
      assert.equal(
        route.length,
        f.segs.reduce((n, g) => n + g.due.length, 0),
      );
      route.forEach((st, k) => {
        if (k) assert.isAtLeast(st.hit, route[k - 1].hit);
      });
    }
});

test("every spot of the correct route is a correct answer, so the watched run scores all correct", () => {
  for (const s of SLOTS)
    for (let i = 0; i < 20; i++) {
      const f = buildFight(s, newCode(), RANDOM),
        route = correctRoute(f);
      f.segs.forEach((g, si) => {
        const res: StepResult[] = [];
        route
          .filter((st) => st.si === si)
          .sort((a, b) => a.j - b.j)
          .forEach((st) => {
            const step = g.scene.steps[st.j],
              base = step.zf ? step.zf(res) : step.z;
            if (!base) throw new Error(`${g.title} step ${st.j + 1} has no zone`);
            const z = rotZone(base, g.k);
            assert.isTrue(inZone(st.p, z), `${g.title} step ${st.j + 1}: ${st.p}`);
            res.push({ p: st.p, ok: true, z, drop: step.drop ? st.p : null });
          });
      });
    }
});

test("the runner waits on a spot until its hit, then runs straight to the next spot", () => {
  const route: Stop[] = [
    { p: [50, 34], hit: 10, show: 5, si: 0, j: 0 },
    { p: [80, 34], hit: 20, show: 5, si: 0, j: 1 },
  ];
  // Before the mechanic shows: at the start, with no target yet.
  assert.deepEqual(runnerAt(route, 1, START), { at: START, target: null });
  // The mechanic is on the arena: still waiting, and the target is the spot for the first hit.
  assert.deepEqual(runnerAt(route, 5.5, START), { at: START, target: route[0] });
  // It leaves LOOK seconds after the mechanic shows, and gets there at run speed.
  const leave = 5 + LOOK,
    arrive = leave + dist(START, [50, 34]) / MOVEMENT_SPEED;
  const mid = runnerAt(route, (leave + arrive) / 2, START);
  assert.isTrue(near(mid.at, [(START[0] + 50) / 2, (START[1] + 34) / 2]), `halfway: ${mid.at}`);
  // On the first spot, the target stays that spot until its hit lands.
  const wait = runnerAt(route, 9.9, START);
  assert.isTrue(near(wait.at, [50, 34]));
  assert.equal(wait.target, route[0]);
  // The hit lands: the target moves on to the next spot, and it runs there.
  assert.equal(runnerAt(route, 10 + REACT / 2, START).target, route[1]);
  const moving = runnerAt(route, 10 + REACT + 1, START);
  assert.isTrue(near(moving.at, [50 + MOVEMENT_SPEED, 34]), `one second after leaving: ${moving.at}`);
  // At the end it stays on the last spot, with no target.
  assert.deepEqual(runnerAt(route, 99, START), { at: [80, 34], target: null });
});

/** Spots the runner reaches a little late, kept for the owner to decide. */
const LATE_KNOWN = [
  // When the sixth weapon is a sword, OT stands in its pocket NE and runs around two tornadoes to the
  // south tornado's bait (Hector's video, 6:25): about 0.6 seconds late without Sprint. Owner to check.
  { slot: "OT", title: "Tornadoes", max: 0.7 },
];

test("at run speed the runner is never more than half a second late to a correct spot", () => {
  const late: string[] = [];
  for (const s of SLOTS)
    for (let i = 0; i < 30; i++) {
      const f = buildFight(s, newCode(), RANDOM),
        route = correctRoute(f);
      // A look-ahead stop is never reached on purpose, so it does not count.
      for (const st of route.filter((x) => !x.lookAhead)) {
        const g = f.segs[st.si];
        // How far short the runner is at the hit, in seconds of running. A Void Stardust puddle
        // counts when it drops, 3 seconds before it goes off, so the runner leaves it then.
        const short = dist(runnerAt(route, st.hit, restOf(f, f.slot)).at, st.p) / MOVEMENT_SPEED;
        if (short > 0.5 && !LATE_KNOWN.some((k) => k.slot === s && g.title === k.title && short <= k.max))
          late.push(`${g.title} step ${st.j + 1}: ${short.toFixed(2)} s`);
      }
    }
  // The route runs to the middle of each spot, so a few tight spots are reached a little after
  // the hit, as in the fight (the Orbital Omen lines come 1.6 seconds apart). None is far off.
  assert.deepEqual(late, []);
});

test("the spread after the puddles goes to the middle of the nearest open gap", () => {
  for (const s of SLOTS)
    for (let i = 0; i < 20; i++) {
      const f = buildFight(s, newCode(), RANDOM),
        route = correctRoute(f);
      f.segs.forEach((g, si) => {
        const steps = g.scene.steps,
          j = steps.findIndex((st) => st.q.startsWith("Puddles done. Comet"));
        if (j < 0) return;
        const spread = route.find((st) => st.si === si && st.j === j),
          last = route.find((st) => st.si === si && st.j === j - 1);
        if (!spread || !last) throw new Error("missing stops");
        // The spread spot is at most as far from the last puddle as the farthest gap (no long detour).
        assert.isBelow(dist(spread.p, last.p), 50, `${g.title}: the spread spot is far from the last puddle`);
      });
    }
});

test("on a sword the route goes to the pocket's best spot, next to the boss", () => {
  let swords = 0;
  for (const s of SLOTS)
    for (let i = 0; i < 10; i++) {
      const f = buildFight(s, newCode(), RANDOM);
      for (const st of correctRoute(f)) {
        const stand = f.segs[st.si].scene.steps[st.j].stand;
        if (!stand) continue;
        swords++;
        assert.isTrue(near(st.p, stand), `${f.segs[st.si].title} step ${st.j + 1}`);
      }
    }
  assert.isAbove(swords, 0, "the fights have swords");
});

test("in a quiet stretch the runner pre-positions for the next mechanic", () => {
  for (const s of SLOTS)
    for (let i = 0; i < 10; i++) {
      const f = buildFight(s, newCode(), RANDOM),
        route = correctRoute(f),
        moves = route.filter((st) => !st.lookAhead);
      let quiet = 0;
      moves.forEach((st, k) => {
        if (k && st.show - moves[k - 1].hit < REST_GAP) return;
        quiet++;
        // When the mechanic shows, the runner already stands on its pre-position. The runner does
        // not take a step of half a unit or less, so it can stand that close instead.
        const at = runnerAt(route, st.show, restOf(f, f.slot)).at;
        const pre = st.pre ?? restOf(f, f.slot)(st.show).p;
        assert.isAtMost(dist(at, pre), 0.5, `${f.segs[st.si].title}: at ${at}, not ${pre}`);
      });
      assert.isAbove(quiet, 2, "the fight has quiet stretches");
      // The first Void Stardust starts with the first puddle north of the boss, and the second at
      // his butt; Massive Meteor stacks where the party waits, in close. So the player
      // pre-positions on the first spot. Other mechanics have no pre-position of their own.
      for (const st of moves) {
        const title = f.segs[st.si].title,
          first = moves.find((m) => m.si === st.si);
        if (title.startsWith("Void Stardust") || title === "Massive Meteor") assert.deepEqual(st.pre, first?.p, title);
        else assert.isUndefined(st.pre, title);
      }
    }
});

test("a look-ahead step has an answer, but the runner does not go there", () => {
  for (const s of SLOTS)
    for (let i = 0; i < 10; i++) {
      const f = buildFight(s, newCode(), RANDOM),
        route = correctRoute(f),
        si = f.segs.findIndex((g) => g.drills.includes("m-void"));
      const pick = route.find((st) => st.si === si && st.j === 0),
        puddle = route.find((st) => st.si === si && st.j === 1);
      if (!pick || !puddle) throw new Error("missing Void Stardust stops");
      assert.isTrue(pick.lookAhead, "the weapon pick is a look-ahead");
      // From the moment the mechanic shows until the first puddle drops, the runner never goes to
      // the weapon, and its target is the first puddle spot (north, by A), never the weapon.
      for (let t = pick.show; t < puddle.hit; t += 0.25) {
        const r = runnerAt(route, t, restOf(f, f.slot));
        assert.isAbove(dist(r.at, pick.p), 8, `at ${t.toFixed(2)} s the runner is on the weapon`);
        assert.equal(r.target, puddle, `at ${t.toFixed(2)} s the target is not the first puddle`);
      }
      assert.isTrue(near(runnerAt(route, puddle.hit, restOf(f, f.slot)).at, puddle.p), "on the first puddle spot when it drops");
    }
});

test("a played-back run follows your clicks, each one at the hit of the step it answered", () => {
  const f = buildFight("H1", "K3PZ", RANDOM),
    g = f.segs[1];
  const route = clickRoute(f, [
    { si: 1, j: 1, p: [30, 30] },
    { si: 1, j: 0, p: [60, 60] },
    { si: 99, j: 0, p: [0, 0] },
  ]);
  assert.deepEqual(
    route.map((st) => st.hit),
    [g.due[0], g.due[1]],
    "in time order, and an unknown mechanic is left out",
  );
  assert.deepEqual(route[0].p, [60, 60]);
});

test("the watched run shows no weapon spot before the boss turns to the first weapon", () => {
  for (const s of SLOTS)
    for (let i = 0; i < 20; i++) {
      const f = buildFight(s, newCode(), RANDOM),
        route = correctRoute(f);
      f.segs.forEach((g, si) => {
        if (!g.turn) return;
        const first = g.scene.steps.length - g.turn.weapons;
        for (const st of route.filter((x) => x.si === si && x.j >= first)) assert.isAtLeast(st.show, g.turn.at, g.title);
        // Just before he turns, the target (and its blue area) is not a weapon spot yet.
        const before = runnerAt(route, g.turn.at - 0.05, restOf(f, f.slot)).target;
        assert.isFalse(before?.si === si && before.j >= first, `${g.title}: a weapon spot shows before he turns`);
      });
    }
});

test("your own click: the marker runs to the spot when you click it, not before", () => {
  const f = buildFight("H1", "K3PZ", RANDOM),
    g = f.segs[1]; // the first Assault Evolved set
  const tClick = g.due[0] - 4,
    p: Point = [30, 30];
  const route = clickRoute(f, [{ si: 1, j: 0, p, t: tClick }]);
  assert.equal(route[0].click, tClick);
  assert.isUndefined(route[0].pre, "your own route takes no pre-position");
  assert.isTrue(near(runnerAt(route, tClick - 0.1, restOf(f, f.slot)).at, restOf(f, f.slot)(0).p), "before the click it stands still");
  // Half a second after the click it is half a second of running on its way.
  assert.closeTo(dist(runnerAt(route, tClick + 0.5, restOf(f, f.slot)).at, restOf(f, f.slot)(0).p), MOVEMENT_SPEED * 0.5, 1e-6);
  assert.isTrue(near(runnerAt(route, g.due[0], restOf(f, f.slot)).at, p), "on the spot when the weapon hits");
});

test("a tower's knockback throws the runner straight away from the tower, to where it lands", () => {
  const tower: Point = [11, 77],
    route: Stop[] = [
      { p: [16, 77], hit: 10, show: 0, si: 0, j: 0, knock: { from: tower, dist: 57.5 } },
      { p: [80, 50], hit: 20, show: 10, si: 1, j: 0 },
    ],
    land: Point = [16 + 57.5, 77];
  assert.ok(near(runnerAt(route, 9.9, START).at, [16, 77]), "on the spot until the hit");
  assert.ok(near(runnerAt(route, 10 + THROW_TIME / 2, START).at, [16 + 57.5 / 2, 77]), "halfway through the throw");
  assert.ok(near(runnerAt(route, 10 + THROW_TIME, START).at, land), "where the throw lands");
  // From the landing, it runs on to the next spot after its reaction time.
  assert.ok(near(runnerAt(route, 10 + THROW_TIME + REACT, START).at, land), "it leaves from where it landed");
  assert.ok(near(thrownTo(tower, 57.5, [16, 77]), land));
});

test("in the full fight, Flatliner and every Arena Split tower throw the runner onto a platform", { timeout: MANY_FIGHTS_TIMEOUT }, () => {
  for (const s of SLOTS)
    for (let i = 0; i < 20; i++) {
      const f = buildFight(s, newCode(), RANDOM),
        knocks = correctRoute(f).filter((st) => st.knock);
      assert.equal(knocks.length, 4, `${s}: Flatliner, the first towers, the second towers and Arcadion Avalanche`);
      for (const st of knocks) {
        const at = runnerAt(correctRoute(f), st.hit + THROW_TIME + 0.01, restOf(f, f.slot)).at,
          onPlatform = at[1] >= 0 && at[1] <= 100 && (at[0] <= 35 ? at[0] >= -15 : at[0] >= 65 && at[0] <= 115);
        assert.ok(onPlatform, `${s}: lands on a platform at (${at.map((v) => v.toFixed(1))})`);
      }
    }
});

test("after each tower's throw, the next round's puddles go toward your end: where you landed, or where you walked", () => {
  for (const s of SLOTS)
    for (let i = 0; i < 40; i++) {
      const f = buildFight(s, newCode(), RANDOM),
        route = correctRoute(f),
        rounds = f.segs.filter((g) => g.drills[0] === "m-split-fire"),
        throws = route.filter((st) => st.knock && f.segs[st.si].drills[0] !== "m-split-line").slice(0, 2);
      throws.forEach((st, r) => {
        const at = runnerAt(route, st.hit + THROW_TIME + 0.01, restOf(f, f.slot)).at,
          setup = rounds[r].scene.setup.join(" "),
          side = setup.match(/on the (west|east) platform/)?.[1],
          // The round's puddles run toward its end: the second puddle's spot shows which way.
          k = rounds[r].scene.steps.findIndex((st) => st.drop),
          first = route.find((x) => x.si === f.segs.indexOf(rounds[r]) && x.j === k),
          second = route.find((x) => x.si === f.segs.indexOf(rounds[r]) && x.j === k + 1);
        if (!first || !second) throw new Error("no puddles");
        assert.equal(at[0] < 50 ? "west" : "east", side, `${s} round ${r + 1}: thrown onto the round's platform`);
        // With no tether for you and your tower mate, one of you walks back to the other end.
        const walked = /so you walk to the/.test(setup),
          landedNorth = at[1] < 50,
          puddlesNorth = second.p[1] < first.p[1];
        assert.equal(puddlesNorth, walked ? !landedNorth : landedNorth, `${s} round ${r + 1}: the puddles go toward your end`);
      });
    }
});

test("the watched run shows no Ultimate Trophy Weapons spot before its weapon spawns", () => {
  for (const s of SLOTS) {
    const f = buildFight(s, newCode(), RANDOM),
      route = correctRoute(f);
    const si = f.segs.findIndex((g) => g.title === "Ultimate Trophy Weapons");
    const spawns = f.segs[si].spawns ?? [];
    assert.lengthOf(spawns, 6);
    for (const st of route.filter((x) => x.si === si)) assert.isAtLeast(st.show, spawns[st.j], `weapon ${st.j + 1}`);
    const before = runnerAt(route, spawns[0] - 0.05, restOf(f, f.slot)).target;
    assert.isFalse(before?.si === si, "the first weapon's spot shows before it spawns");
  }
});

test("Watch the Correct Moves stands on your side before Flatliner, and it throws you to your lineup spot", () => {
  for (const s of SLOTS) {
    const f = buildFight(s, newCode(), RANDOM),
      si = f.segs.findIndex((g) => g.drills[0] === "m-split-line"),
      g = f.segs[si],
      route = correctRoute(f),
      [flatliner, lineup] = [0, 1].map((j) => g.scene.steps[j].z),
      west = partyOf(s).lp === 1;
    if (!flatliner || !lineup) throw new Error("the lineup steps have no zone");
    const before = runnerAt(route, g.due[0] - 0.01, restOf(f, f.slot)).at,
      after = runnerAt(route, g.due[0] + THROW_TIME + 0.01, restOf(f, f.slot)).at;
    assert.ok(inZone(before, flatliner), `${s}: before Flatliner at (${before.map((v) => v.toFixed(1))})`);
    assert.equal(before[0] < 50, west, `${s}: on your own side of the boss`);
    assert.ok(inZone(after, lineup), `${s}: thrown to the lineup spot, at (${after.map((v) => v.toFixed(1))})`);
  }
});

test("Watch the Correct Moves is clear of the NE rock when it explodes after the second Line Stack", () => {
  // The broken NE rock explodes at cactbot's first Meteorain "Explosion" (BossMod ExplosionComet).
  const at = cactbot("Explosion", 3),
    blast = rockExplosion(METEOR_ROCKS.ne);
  for (const s of SLOTS)
    for (let i = 0; i < 5; i++) {
      const f = buildFight(s, newCode(), RANDOM),
        p = runnerAt(correctRoute(f), at, restOf(f, f.slot)).at;
      assert.isFalse(attackHits(blast, p), `${s}: at (${p.map((v) => v.toFixed(1))}) as the NE rock explodes`);
    }
});
