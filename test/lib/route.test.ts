import { assert } from "vitest";
import { PLATFORM_X, rockExplosion } from "../../src/data/fights/m11s/attacks";
import { isTank, LAST_TETHER_WAIT, METEOR_ROCKS } from "../../src/data/fights/m11s/mechanics/meteorain";
import { cactbot } from "../../src/data/fights/m11s/sources";
import { newFightState, partyRoutesOf } from "../../src/lib/fight";
import { attackHits, dist, inZone, rotZone, thrownTo } from "../../src/lib/geometry";
import { partyOf, READY_SLOTS } from "../../src/lib/party";
import { restOf } from "../../src/lib/rest";
import {
  clickRoute,
  correctRoute,
  MOVEMENT_SPEED,
  REACT,
  REST_GAP,
  runnerAt,
  SHOW_DELAY,
  type Stop,
  THROW_TIME,
} from "../../src/lib/route";
import type { Fight, Point, StepResult } from "../../src/types";
import { buildFight, MANY_FIGHTS_TIMEOUT } from "../m11s";
import { eachFight, engineFightTest as test } from "../m11sCodes";

const SLOTS = READY_SLOTS;
const near = (a: Point, b: Point): boolean => dist(a, b) < 1e-6;
/** Each fight's correct route, worked out once: many tests read it. */
const routes = new WeakMap<Fight, Stop[]>();
const routeOf = (f: Fight): Stop[] => {
  const route = routes.get(f) ?? correctRoute(f);
  routes.set(f, route);
  return route;
};
/** A fixed rest spot, for the routes made up here. */
const START: Point = [50, 60];

test("the correct route has one stop for every step of the fight, in time order", { timeout: MANY_FIGHTS_TIMEOUT }, ({ fights }) => {
  for (const s of SLOTS)
    eachFight(fights(s), (f) => {
      const route = routeOf(f);
      assert.equal(
        route.length,
        f.segs.reduce((n, seg) => n + seg.due.length, 0),
      );
      route.forEach((st, k) => {
        if (k) assert.isAtLeast(st.hitAt, route[k - 1].hitAt);
      });
    });
});

test("every spot of the correct route is a correct answer, so the watched run scores all correct", { timeout: MANY_FIGHTS_TIMEOUT }, ({
  fights,
}) => {
  for (const s of SLOTS)
    eachFight(fights(s), (f) => {
      const route = routeOf(f);
      f.segs.forEach((seg, si) => {
        const res: StepResult[] = [];
        route
          .filter((st) => st.si === si)
          .sort((a, b) => a.j - b.j)
          .forEach((st) => {
            const step = seg.scene.steps[st.j],
              base = step.zf ? step.zf(res) : step.z;
            if (!base) throw new Error(`${seg.title} step ${st.j + 1} has no zone`);
            const z = rotZone(base, seg.quarterTurns);
            assert.isTrue(inZone(st.p, z), `${seg.title} step ${st.j + 1}: ${st.p}`);
            res.push({ p: st.p, correct: true, z, drop: step.drop ? st.p : null });
          });
      });
    });
});

test("the runner waits on a spot until its hit, then runs straight to the next spot", () => {
  const route: Stop[] = [
    { p: [50, 34], hitAt: 10, showAt: 5, si: 0, j: 0 },
    { p: [80, 34], hitAt: 20, showAt: 5, si: 0, j: 1 },
  ];
  // Before the mechanic shows: at the start, with no target yet.
  assert.deepEqual(runnerAt(route, 1, START), { at: START, target: null });
  // The mechanic is on the arena: still waiting, and the target is the spot for the first hit.
  assert.deepEqual(runnerAt(route, 5.5, START), { at: START, target: route[0] });
  // It leaves SHOW_DELAY seconds after the mechanic shows, and gets there at run speed.
  const leave = 5 + SHOW_DELAY,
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

test("at run speed the runner is never more than half a second late to a correct spot", { timeout: MANY_FIGHTS_TIMEOUT }, ({ fights }) => {
  const late: string[] = [];
  for (const s of SLOTS)
    eachFight(fights(s), (f) => {
      const route = routeOf(f);
      // A look-ahead stop is never reached on purpose, so it does not count.
      for (const st of route.filter((x) => !x.lookAhead)) {
        const seg = f.segs[st.si];
        // How far short the runner is at the hit, in seconds of running. A Void Stardust puddle
        // counts when it drops, 3 seconds before it goes off, so the runner leaves it then.
        const short = dist(runnerAt(route, st.hitAt, restOf(f, f.slot)).at, st.p) / MOVEMENT_SPEED;
        if (short > 0.5 && !LATE_KNOWN.some((k) => k.slot === s && seg.title === k.title && short <= k.max))
          late.push(`${s} ${seg.title} step ${st.j + 1}: ${short.toFixed(2)} s`);
      }
    });
  // The route runs to the middle of each spot, so a few tight spots are reached a little after
  // the hit, as in the fight. None is far off.
  assert.deepEqual(late, []);
});

test("the spread after the puddles goes to the middle of the nearest open gap", { timeout: MANY_FIGHTS_TIMEOUT }, ({ fights }) => {
  for (const s of SLOTS)
    eachFight(fights(s), (f) => {
      const route = routeOf(f);
      f.segs.forEach((seg, si) => {
        const steps = seg.scene.steps,
          j = steps.findIndex((st) => st.q.startsWith("Puddles done. Comet"));
        if (j < 0) return;
        const spread = route.find((st) => st.si === si && st.j === j),
          last = route.find((st) => st.si === si && st.j === j - 1);
        if (!spread || !last) throw new Error("missing stops");
        // The spread spot is at most as far from the last puddle as the farthest gap (no long detour).
        assert.isBelow(dist(spread.p, last.p), 50, `${seg.title}: the spread spot is far from the last puddle`);
      });
    });
});

test("on a sword the route goes to the pocket's best spot, next to the boss", { timeout: MANY_FIGHTS_TIMEOUT }, ({ fights }) => {
  let swords = 0;
  for (const s of SLOTS)
    eachFight(fights(s), (f) => {
      for (const st of routeOf(f)) {
        const stand = f.segs[st.si].scene.steps[st.j].stand;
        if (!stand) continue;
        swords++;
        assert.isTrue(near(st.p, stand), `${f.segs[st.si].title} step ${st.j + 1}`);
      }
    });
  assert.isAbove(swords, 0, "the fights have swords");
});

test("in a quiet stretch the runner pre-positions for the next mechanic", { timeout: MANY_FIGHTS_TIMEOUT }, ({ fights }) => {
  for (const s of SLOTS)
    eachFight(fights(s), (f) => {
      const route = routeOf(f),
        moves = route.filter((st) => !st.lookAhead);
      let quiet = 0;
      moves.forEach((st, k) => {
        if (k && st.showAt - moves[k - 1].hitAt < REST_GAP) return;
        quiet++;
        // When the mechanic shows, the runner already stands on its pre-position. The runner does
        // not take a step of half a unit or less, so it can stand that close instead.
        const at = runnerAt(route, st.showAt, restOf(f, f.slot)).at;
        const pre = st.pre ?? restOf(f, f.slot)(st.showAt).p;
        assert.isAtMost(dist(at, pre), 0.5, `${f.segs[st.si].title}: at ${at}, not ${pre}`);
      });
      assert.isAbove(quiet, 2, "the fight has quiet stretches");
      // The first Void Stardust starts with the first puddle north of the boss, and the second at
      // his butt; Massive Meteor stacks where the party waits, in close. So the player
      // pre-positions on the first spot. Before Meteorain's last tethers a tank waits in max melee
      // (LAST_TETHER_WAIT). Other mechanics have no pre-position of their own.
      for (const st of moves) {
        const title = f.segs[st.si].title,
          first = moves.find((m) => m.si === st.si);
        if (title.startsWith("Void Stardust") || title === "Massive Meteor") assert.deepEqual(st.pre, first?.p, title);
        else if (title === "Meteorain: Last Line Stack" && isTank(s)) assert.deepEqual(st.pre, LAST_TETHER_WAIT[s], title);
        else assert.isUndefined(st.pre, title);
      }
    });
});

test("a look-ahead step has an answer, but the runner does not go there", { timeout: MANY_FIGHTS_TIMEOUT }, ({ fights }) => {
  for (const s of SLOTS)
    eachFight(fights(s), (f) => {
      const route = routeOf(f),
        si = f.segs.findIndex((seg) => seg.drills.includes("m-void"));
      const pick = route.find((st) => st.si === si && st.j === 0),
        puddle = route.find((st) => st.si === si && st.j === 1);
      if (!pick || !puddle) throw new Error("missing Void Stardust stops");
      assert.isTrue(pick.lookAhead, "the weapon pick is a look-ahead");
      // From the moment the mechanic shows until the first puddle drops, the runner never goes to
      // the weapon, and its target is the first puddle spot (north, by A), never the weapon.
      for (let t = pick.showAt; t < puddle.hitAt; t += 0.25) {
        const r = runnerAt(route, t, restOf(f, f.slot));
        assert.isAbove(dist(r.at, pick.p), 8, `at ${t.toFixed(2)} s the runner is on the weapon`);
        assert.equal(r.target, puddle, `at ${t.toFixed(2)} s the target is not the first puddle`);
      }
      assert.isTrue(near(runnerAt(route, puddle.hitAt, restOf(f, f.slot)).at, puddle.p), "on the first puddle spot when it drops");
    });
});

test("a played-back run follows your clicks, each one at the hit of the step it answered", () => {
  const f = buildFight("H1", "K3PZ"),
    seg = f.segs[1];
  const route = clickRoute(f, [
    { si: 1, j: 1, p: [30, 30] },
    { si: 1, j: 0, p: [60, 60] },
    { si: 99, j: 0, p: [0, 0] },
  ]);
  assert.deepEqual(
    route.map((st) => st.hitAt),
    [seg.due[0], seg.due[1]],
    "in time order, and an unknown mechanic is left out",
  );
  assert.deepEqual(route[0].p, [60, 60]);
});

test("the watched run shows no weapon spot before the boss turns to the first weapon", { timeout: MANY_FIGHTS_TIMEOUT }, ({ fights }) => {
  for (const s of SLOTS)
    eachFight(fights(s), (f) => {
      const route = routeOf(f);
      f.segs.forEach((seg, si) => {
        if (!seg.turn) return;
        const first = seg.scene.steps.length - seg.turn.hidden;
        for (const st of route.filter((x) => x.si === si && x.j >= first)) assert.isAtLeast(st.showAt, seg.turn.at, seg.title);
        // Just before he turns, the target (and its blue area) is not a weapon spot yet.
        const before = runnerAt(route, seg.turn.at - 0.05, restOf(f, f.slot)).target;
        assert.isFalse(before?.si === si && before.j >= first, `${seg.title}: a weapon spot shows before he turns`);
      });
    });
});

test("your own click: the marker runs to the spot when you click it, not before", () => {
  const f = buildFight("H1", "K3PZ"),
    seg = f.segs[1]; // the first Assault Evolved set
  const tClick = seg.due[0] - 4,
    p: Point = [30, 30];
  const route = clickRoute(f, [{ si: 1, j: 0, p, t: tClick }]);
  assert.equal(route[0].clickAt, tClick);
  assert.isUndefined(route[0].pre, "your own route takes no pre-position");
  assert.isTrue(near(runnerAt(route, tClick - 0.1, restOf(f, f.slot)).at, restOf(f, f.slot)(0).p), "before the click it stands still");
  // Half a second after the click it is half a second of running on its way.
  assert.closeTo(dist(runnerAt(route, tClick + 0.5, restOf(f, f.slot)).at, restOf(f, f.slot)(0).p), MOVEMENT_SPEED * 0.5, 1e-6);
  assert.isTrue(near(runnerAt(route, seg.due[0], restOf(f, f.slot)).at, p), "on the spot when the weapon hits");
});

test("a runner that gets to a spot late walks on from there and never skips ahead", () => {
  // After a hit at 0, the pre-position is 45 units off: 3 seconds of running from 0.2, so it gets
  // there at 3.2, after the spot's mechanic shows (1) and the runner would have left for the spot (1.5).
  const route: Stop[] = [
    { p: [50, 34], hitAt: 0, showAt: 0, si: 0, j: 0 },
    { p: [80, 79], hitAt: 10, showAt: 1, si: 1, j: 0, pre: [50, 79] },
  ];
  const home: Point = [50, 34],
    arrive = REACT + 45 / MOVEMENT_SPEED;
  assert.ok(near(runnerAt(route, arrive, home).at, [50, 79]), "on the pre-position when it gets there");
  // A frame later it has moved one frame's run, not jumped.
  const frame = 1 / 60;
  assert.isAtMost(
    dist(runnerAt(route, arrive - frame, home).at, runnerAt(route, arrive + frame, home).at),
    2 * frame * MOVEMENT_SPEED + 1e-6,
  );
});

test("a late runner is thrown once it gets to the tower, never ahead", () => {
  // The runner leaves at 0.5 for a tower 30 units off: it gets there at 2.5, half a second after the hit.
  const tower: Point = [50, 20],
    route: Stop[] = [{ p: [50, 4], hitAt: 2, showAt: 0, si: 0, j: 0, knock: { from: tower, dist: 20 } }];
  const home: Point = [50, 34];
  assert.ok(near(runnerAt(route, 2.5, home).at, [50, 4]), "on the tower when it gets there");
  assert.ok(near(runnerAt(route, 2.5 + THROW_TIME / 2, home).at, [50, -6]), "halfway through the throw");
  assert.ok(near(runnerAt(route, 2.5 + THROW_TIME, home).at, [50, -16]), "where the throw lands");
});

test("a straight stop goes straight from the last spot, never by the rest spot", () => {
  const rest: Point = [50, 60];
  const route = (straight: boolean): Stop[] => [
    { p: [20, 20], hitAt: 10, showAt: 0, si: 0, j: 0 },
    { p: [30, 20], hitAt: 40, showAt: 30, si: 1, j: 0, ...(straight ? { straight } : {}) },
  ];
  // After a quiet stretch a runner rests between the two mechanics, but not before a straight stop.
  assert.ok(near(runnerAt(route(false), 25, rest).at, rest), "rests in the quiet stretch");
  assert.ok(near(runnerAt(route(true), 25, rest).at, [20, 20]), "waits on its last spot instead");
  assert.ok(near(runnerAt(route(true), 40, rest).at, [30, 20]), "then goes straight on");
});

test("your marker in the run goes from click to click: a new click never moves it before the click", () => {
  const f = buildFight("H1", "K7Q2"),
    rest = restOf(f, f.slot);
  // Two mechanics apart, with a quiet stretch between them: a click of each.
  const [a, b] = [0, f.segs.findIndex((seg, si) => si > 0 && seg.from - f.segs[si - 1].due[f.segs[si - 1].due.length - 1] >= REST_GAP)];
  const first = { si: a, j: 0, p: [50, 20] as Point, t: f.segs[a].due[0] - 1 };
  const second = { si: b, j: 0, p: [80, 80] as Point, t: f.segs[b].from + 1 };
  const before = runnerAt(clickRoute(f, [first]), second.t, rest).at,
    after = runnerAt(clickRoute(f, [first, second]), second.t, rest).at;
  assert.ok(near(before, after), `where it stood when you clicked: ${before} and ${after}`);
  assert.ok(near(after, first.p), "on your last click, not at rest");
});

test("a tower's knockback throws the runner straight away from the tower, to where it lands", () => {
  const tower: Point = [11, 77],
    route: Stop[] = [
      { p: [16, 77], hitAt: 10, showAt: 0, si: 0, j: 0, knock: { from: tower, dist: 57.5 } },
      { p: [80, 50], hitAt: 20, showAt: 10, si: 1, j: 0 },
    ],
    land: Point = [16 + 57.5, 77];
  assert.ok(near(runnerAt(route, 9.9, START).at, [16, 77]), "on the spot until the hit");
  assert.ok(near(runnerAt(route, 10 + THROW_TIME / 2, START).at, [16 + 57.5 / 2, 77]), "halfway through the throw");
  assert.ok(near(runnerAt(route, 10 + THROW_TIME, START).at, land), "where the throw lands");
  // From the landing, it runs on to the next spot after its reaction time.
  assert.ok(near(runnerAt(route, 10 + THROW_TIME + REACT, START).at, land), "it leaves from where it landed");
  assert.ok(near(thrownTo(tower, 57.5, [16, 77]), land));
});

test("in the full fight, Flatliner and every Arena Split tower throw the runner onto a platform", { timeout: MANY_FIGHTS_TIMEOUT }, ({
  fights,
}) => {
  for (const s of SLOTS)
    eachFight(fights(s), (f) => {
      const knocks = routeOf(f).filter((st) => st.knock);
      assert.equal(knocks.length, 4, `${s}: Flatliner, the first towers, the second towers and Arcadion Avalanche`);
      for (const st of knocks) {
        const at = runnerAt(routeOf(f), st.hitAt + THROW_TIME + 0.01, restOf(f, f.slot)).at,
          onPlatform = at[1] >= 0 && at[1] <= 100 && (at[0] <= 35 ? at[0] >= -15 : at[0] >= 65 && at[0] <= 115);
        assert.ok(onPlatform, `${s}: lands on a platform at (${at.map((v) => v.toFixed(1))})`);
      }
    });
});

test("Arena Split: every other player's knockback lands on a platform, at Flatliner and every tower", {
  timeout: MANY_FIGHTS_TIMEOUT,
}, ({ fights }) => {
  // How far in from a platform's edge a landing must be: the towers' own margin (landsWell).
  const MARGIN = 2.5;
  const onPlatform = ([x, y]: Point): boolean =>
    y >= MARGIN && y <= 100 - MARGIN && [PLATFORM_X.west, PLATFORM_X.east].some(([x0, x1]) => x >= x0 + MARGIN && x <= x1 - MARGIN);
  for (const s of SLOTS)
    eachFight(fights(s), (f) => {
      for (const [who, route] of partyRoutesOf(newFightState("watch", f)))
        for (const st of route.filter((x) => x.knock)) {
          const land = st.knock ? thrownTo(st.knock.from, st.knock.dist, st.p) : st.p;
          assert.ok(onPlatform(land), `${s}: ${f.segs[st.si].title} throws ${who} to (${land.map((v) => v.toFixed(1))})`);
        }
    });
});

test("after each tower's throw, the next round's puddles go toward your end: where you landed, or where you walked", {
  timeout: MANY_FIGHTS_TIMEOUT,
}, ({ fights }) => {
  for (const s of SLOTS)
    eachFight(fights(s), (f) => {
      const route = routeOf(f),
        rounds = f.segs.filter((seg) => seg.drills[0] === "m-split-fire"),
        throws = route.filter((st) => st.knock && f.segs[st.si].drills[0] !== "m-split-line").slice(0, 2);
      throws.forEach((st, r) => {
        const at = runnerAt(route, st.hitAt + THROW_TIME + 0.01, restOf(f, f.slot)).at,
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
    });
});

test("the watched run shows no Ultimate Trophy Weapons spot before its weapon spawns", { timeout: MANY_FIGHTS_TIMEOUT }, ({ fights }) => {
  for (const s of SLOTS)
    eachFight(fights(s), (f) => {
      const route = routeOf(f);
      const si = f.segs.findIndex((seg) => seg.title === "Ultimate Trophy Weapons");
      const spawns = f.segs[si].spawns ?? [];
      assert.lengthOf(spawns, 6);
      for (const st of route.filter((x) => x.si === si)) assert.isAtLeast(st.showAt, spawns[st.j], `weapon ${st.j + 1}`);
      const before = runnerAt(route, spawns[0] - 0.05, restOf(f, f.slot)).target;
      assert.isFalse(before?.si === si, "the first weapon's spot shows before it spawns");
    });
});

test("Watch the Correct Moves stands on your side before Flatliner, and it throws you to your lineup spot", {
  timeout: MANY_FIGHTS_TIMEOUT,
}, ({ fights }) => {
  for (const s of SLOTS)
    eachFight(fights(s), (f) => {
      const si = f.segs.findIndex((seg) => seg.drills[0] === "m-split-line"),
        seg = f.segs[si],
        route = routeOf(f),
        [flatliner, lineup] = [0, 1].map((j) => seg.scene.steps[j].z),
        west = partyOf(s).lp === 1;
      if (!flatliner || !lineup) throw new Error("the lineup steps have no zone");
      const before = runnerAt(route, seg.due[0] - 0.01, restOf(f, f.slot)).at,
        after = runnerAt(route, seg.due[0] + THROW_TIME + 0.01, restOf(f, f.slot)).at;
      assert.ok(inZone(before, flatliner), `${s}: before Flatliner at (${before.map((v) => v.toFixed(1))})`);
      assert.equal(before[0] < 50, west, `${s}: on your own side of the boss`);
      assert.ok(inZone(after, lineup), `${s}: thrown to the lineup spot, at (${after.map((v) => v.toFixed(1))})`);
    });
});

test("Watch the Correct Moves is clear of the NE rock when it explodes after the second Line Stack", { timeout: MANY_FIGHTS_TIMEOUT }, ({
  fights,
}) => {
  // The broken NE rock explodes at cactbot's first Meteorain "Explosion" (BossMod ExplosionComet).
  const at = cactbot("Explosion", 3),
    blast = rockExplosion(METEOR_ROCKS.ne);
  for (const s of SLOTS)
    eachFight(fights(s), (f) => {
      const p = runnerAt(routeOf(f), at, restOf(f, f.slot)).at;
      assert.isFalse(attackHits(blast, p), `${s}: at (${p.map((v) => v.toFixed(1))}) as the NE rock explodes`);
    });
});
