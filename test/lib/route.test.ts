// The routes of the markers on the fight clock: the correct route Watch the Correct Moves runs,
// your clicks in the run, and the runner that walks them. The rules run on every fight and on the
// made-up test fight; M11S's own moments are in test/data/fights/m11s/route.test.ts.
import { assert, describe } from "vitest";
import { OFF_OTHERS } from "../../src/lib/areas";
import { dist, inZone, rot, rotZone, thrownTo } from "../../src/lib/geometry";
import { READY_ROLES } from "../../src/lib/party";
import { restOf } from "../../src/lib/rest";
import {
  clickRoute,
  correctRoute,
  MOVEMENT_SPEED,
  nextStop,
  REACT,
  REST_GAP,
  runnerAt,
  SHOW_DELAY,
  type Stop,
  THROW_TIME,
} from "../../src/lib/route";
import type { Fight, Point, StepResult } from "../../src/types";
import { ENGINE_FIGHTS, eachFight, MANY_FIGHTS_TIMEOUT, engineFightTest as test } from "../fights";
import { TEST_FIGHT } from "../fixtures/testFight";
import { knownOf } from "../known";
import { near } from "../points";

/** Each fight's correct route, worked out once: many tests read it. */
const routes = new WeakMap<Fight, Stop[]>();
const routeOf = (f: Fight): Stop[] => {
  const route = routes.get(f) ?? correctRoute(f);
  routes.set(f, route);
  return route;
};
/** A fixed rest spot, for the routes made up here. */
const START: Point = [50, 60];

describe.each(ENGINE_FIGHTS)("$id", (data) => {
  const fight = (code: string): Fight => data.fullFight.build("H1", code, data.fullFight.random);

  test("the correct route has one stop for every step of the fight, in time order", { timeout: MANY_FIGHTS_TIMEOUT }, ({ fights }) => {
    for (const role of READY_ROLES)
      eachFight(fights(data, role), (f) => {
        const route = routeOf(f);
        assert.equal(
          route.length,
          f.segs.reduce((n, seg) => n + seg.due.length, 0),
        );
        route.forEach((st, k) => {
          if (k) assert.isAtLeast(st.hitTime, route[k - 1].hitTime);
        });
      });
  });

  test("every spot of the correct route is a correct answer, so the watched run scores all correct", {
    timeout: MANY_FIGHTS_TIMEOUT,
  }, ({ fights }) => {
    for (const role of READY_ROLES)
      eachFight(fights(data, role), (f) => {
        const route = routeOf(f);
        f.segs.forEach((seg, si) => {
          const res: StepResult[] = [];
          route
            .filter((st) => st.si === si)
            .sort((a, b) => a.stepIndex - b.stepIndex)
            .forEach((st) => {
              const step = seg.scene.steps[st.stepIndex],
                base = step.zoneFrom ? step.zoneFrom(res) : step.zone;
              if (!base) throw new Error(`${seg.title} step ${st.stepIndex + 1} has no zone`);
              const z = rotZone(base, seg.quarterTurns);
              assert.isTrue(inZone(st.spot, z), `${seg.title} step ${st.stepIndex + 1}: ${st.spot}`);
              res.push({ spot: st.spot, correct: true, zone: z, drop: step.drop ? st.spot : null });
            });
        });
      });
  });

  test("at run speed the runner is never more than half a second late to a correct spot", { timeout: MANY_FIGHTS_TIMEOUT }, ({
    fights,
  }) => {
    const late: string[] = [];
    // Spots the runner reaches a little late, kept in the fight's known.ts for the owner to decide.
    const known = knownOf(data.id).late ?? [];
    const seen = new Set<(typeof known)[number]>();
    for (const role of READY_ROLES)
      eachFight(fights(data, role), (f) => {
        const route = routeOf(f);
        // A look-ahead stop is never reached on purpose, so it does not count.
        for (const st of route.filter((x) => !x.lookAhead)) {
          const seg = f.segs[st.si];
          // How far short the runner is at the hit, in seconds of running. A dropped puddle
          // counts when it drops, before it goes off, so the runner leaves it then.
          const short = dist(runnerAt(route, st.hitTime, restOf(f, f.role)).at, st.spot) / MOVEMENT_SPEED;
          if (short <= 0.5) continue;
          const k = known.find((x) => x.role === role && x.title === seg.title && x.step === st.stepIndex + 1 && short <= x.max);
          if (k) seen.add(k);
          else late.push(`${role} ${seg.title} step ${st.stepIndex + 1}: ${short.toFixed(2)} s`);
        }
      });
    // The route runs to the middle of each spot, so a few tight spots are reached a little after
    // the hit, as in the fight. None is far off.
    assert.deepEqual(late, []);
    // A known case that no longer happens is out of date: take it out of the fight's known.ts.
    assert.deepEqual(
      known.filter((k) => !seen.has(k)),
      [],
      "known late cases that are no longer late",
    );
  });

  test("a step with a spot to stand on (a sword's pocket) sends the route to that spot", { timeout: MANY_FIGHTS_TIMEOUT }, ({ fights }) => {
    for (const role of READY_ROLES)
      eachFight(fights(data, role), (f) => {
        for (const st of routeOf(f)) {
          // A stand spot is in the scene's own units; the route's are turned with the arena.
          const seg = f.segs[st.si],
            stand = seg.scene.steps[st.stepIndex].stand;
          if (stand) assert.isTrue(near(st.spot, rot(stand, seg.quarterTurns)), `${f.segs[st.si].title} step ${st.stepIndex + 1}`);
        }
      });
  });

  test("in a quiet stretch the runner pre-positions for the next mechanic", { timeout: MANY_FIGHTS_TIMEOUT }, ({ fights }) => {
    for (const role of READY_ROLES)
      eachFight(fights(data, role), (f) => {
        const route = routeOf(f),
          moves = route.filter((st) => !st.lookAhead);
        moves.forEach((st, k) => {
          // Inside one mechanic the runner never rests: a step held until its attack's last hit
          // (FightSeg.lastHits) leaves a long wait before the next one, but no quiet stretch.
          if (k && (st.si === moves[k - 1].si || st.showTime - moves[k - 1].hitTime < REST_GAP)) return;
          // When the mechanic shows, the runner already stands on its pre-position. The runner does
          // not take a step of half a unit or less, so it can stand that close instead.
          const at = runnerAt(route, st.showTime, restOf(f, f.role)).at;
          const pre = st.pre ?? restOf(f, f.role)(st.showTime).p;
          assert.isAtMost(dist(at, pre), 0.5, `${f.segs[st.si].title}: at ${at}, not ${pre}`);
        });
      });
  });

  test("the watched run shows no weapon spot before the boss turns to the first weapon", { timeout: MANY_FIGHTS_TIMEOUT }, ({ fights }) => {
    for (const role of READY_ROLES)
      eachFight(fights(data, role), (f) => {
        const route = routeOf(f);
        f.segs.forEach((seg, si) => {
          if (!seg.turn) return;
          const first = seg.scene.steps.length - seg.turn.hidden;
          for (const st of route.filter((x) => x.si === si && x.stepIndex >= first)) assert.isAtLeast(st.showTime, seg.turn.at, seg.title);
          // Just before he turns, the target (and its blue area) is not a weapon spot yet.
          const before = runnerAt(route, seg.turn.at - 0.05, restOf(f, f.role)).target;
          assert.isFalse(before?.si === si && before.stepIndex >= first, `${seg.title}: a weapon spot shows before he turns`);
        });
      });
  });

  test("a played-back run follows your clicks, each one at the hit of the step it answered", () => {
    const f = fight("K3PZ"),
      seg = f.segs[1];
    const route = clickRoute(f, [
      { si: 1, stepIndex: 1, spot: [30, 30] },
      { si: 1, stepIndex: 0, spot: [60, 60] },
      { si: 99, stepIndex: 0, spot: [0, 0] },
    ]);
    assert.deepEqual(
      route.map((st) => st.hitTime),
      [seg.due[0], seg.due[1]],
      "in time order, and an unknown mechanic is left out",
    );
    assert.deepEqual(route[0].spot, [60, 60]);
  });

  test("your own click: the marker runs to the spot when you click it, not before", () => {
    const f = fight("K3PZ"),
      seg = f.segs[1];
    const tClick = seg.due[0] - 4,
      p: Point = [30, 30];
    const route = clickRoute(f, [{ si: 1, stepIndex: 0, spot: p, time: tClick }]);
    assert.equal(route[0].clickTime, tClick);
    assert.isUndefined(route[0].pre, "your own route takes no pre-position");
    assert.isTrue(near(runnerAt(route, tClick - 0.1, restOf(f, f.role)).at, restOf(f, f.role)(0).p), "before the click it stands still");
    // Half a second after the click it is half a second of running on its way.
    assert.closeTo(dist(runnerAt(route, tClick + 0.5, restOf(f, f.role)).at, restOf(f, f.role)(0).p), MOVEMENT_SPEED * 0.5, 1e-6);
    assert.isTrue(near(runnerAt(route, seg.due[0], restOf(f, f.role)).at, p), "on the spot when the hit lands");
  });

  test("your marker in the run goes from click to click: a new click never moves it before the click", () => {
    const f = fight("K7Q2"),
      rest = restOf(f, f.role);
    // Two mechanics apart, with a quiet stretch between them: a click of each.
    const [a, b] = [0, f.segs.findIndex((seg, si) => si > 0 && seg.from - f.segs[si - 1].due[f.segs[si - 1].due.length - 1] >= REST_GAP)];
    const first = { si: a, stepIndex: 0, spot: [50, 20] as Point, time: f.segs[a].due[0] - 1 };
    const second = { si: b, stepIndex: 0, spot: [80, 80] as Point, time: f.segs[b].from + 1 };
    const before = runnerAt(clickRoute(f, [first]), second.time, rest).at,
      after = runnerAt(clickRoute(f, [first, second]), second.time, rest).at;
    assert.ok(near(before, after), `where it stood when you clicked: ${before} and ${after}`);
    assert.ok(near(after, first.spot), "on your last click, not at rest");
  });
});

// The runner on routes made up here.
test("the runner waits on a spot until its hit, then runs straight to the next spot", () => {
  const route: Stop[] = [
    { spot: [50, 34], hitTime: 10, showTime: 5, si: 0, stepIndex: 0 },
    { spot: [80, 34], hitTime: 20, showTime: 5, si: 0, stepIndex: 1 },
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

test("nextStop is the first stop that has shown and not hit yet, skipping look-ahead stops", () => {
  const route: Stop[] = [
    { spot: [50, 34], hitTime: 10, showTime: 5, si: 0, stepIndex: 0, lookAhead: true },
    { spot: [60, 34], hitTime: 12, showTime: 5, si: 0, stepIndex: 1 },
    { spot: [80, 34], hitTime: 20, showTime: 15, si: 0, stepIndex: 2 },
  ];
  assert.isNull(nextStop(route, 1));
  assert.equal(nextStop(route, 6), route[1]);
  // Between the second hit and the third stop showing, there is none.
  assert.isNull(nextStop(route, 13));
  assert.equal(nextStop(route, 16), route[2]);
  assert.isNull(nextStop(route, 20));
  // runnerAt's target is the same stop.
  assert.equal(runnerAt(route, 6, START).target, nextStop(route, 6));
});

test("a runner that gets to a spot late walks on from there and never skips ahead", () => {
  // After a hit at 0, the pre-position is 45 units off: 3 seconds of running from 0.2, so it gets
  // there at 3.2, after the spot's mechanic shows (1) and the runner would have left for the spot (1.5).
  const route: Stop[] = [
    { spot: [50, 34], hitTime: 0, showTime: 0, si: 0, stepIndex: 0 },
    { spot: [80, 79], hitTime: 10, showTime: 1, si: 1, stepIndex: 0, pre: [50, 79] },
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
    route: Stop[] = [{ spot: [50, 4], hitTime: 2, showTime: 0, si: 0, stepIndex: 0, knock: { from: tower, dist: 20 } }];
  const home: Point = [50, 34];
  assert.ok(near(runnerAt(route, 2.5, home).at, [50, 4]), "on the tower when it gets there");
  assert.ok(near(runnerAt(route, 2.5 + THROW_TIME / 2, home).at, [50, -6]), "halfway through the throw");
  assert.ok(near(runnerAt(route, 2.5 + THROW_TIME, home).at, [50, -16]), "where the throw lands");
});

test("a straight stop goes straight from the last spot, never by the rest spot", () => {
  const rest: Point = [50, 60];
  const route = (straight: boolean): Stop[] => [
    { spot: [20, 20], hitTime: 10, showTime: 0, si: 0, stepIndex: 0 },
    { spot: [30, 20], hitTime: 40, showTime: 30, si: 1, stepIndex: 0, ...(straight ? { straight } : {}) },
  ];
  // After a quiet stretch a runner rests between the two mechanics, but not before a straight stop.
  assert.ok(near(runnerAt(route(false), 25, rest).at, rest), "rests in the quiet stretch");
  assert.ok(near(runnerAt(route(true), 25, rest).at, [20, 20]), "waits on its last spot instead");
  assert.ok(near(runnerAt(route(true), 40, rest).at, [30, 20]), "then goes straight on");
});

test("a tower's knockback throws the runner straight away from the tower, to where it lands", () => {
  const tower: Point = [11, 77],
    route: Stop[] = [
      { spot: [16, 77], hitTime: 10, showTime: 0, si: 0, stepIndex: 0, knock: { from: tower, dist: 57.5 } },
      { spot: [80, 50], hitTime: 20, showTime: 10, si: 1, stepIndex: 0 },
    ],
    land: Point = [16 + 57.5, 77];
  assert.ok(near(runnerAt(route, 9.9, START).at, [16, 77]), "on the spot until the hit");
  assert.ok(near(runnerAt(route, 10 + THROW_TIME / 2, START).at, [16 + 57.5 / 2, 77]), "halfway through the throw");
  assert.ok(near(runnerAt(route, 10 + THROW_TIME, START).at, land), "where the throw lands");
  // From the landing, it runs on to the next spot after its reaction time.
  assert.ok(near(runnerAt(route, 10 + THROW_TIME + REACT, START).at, land), "it leaves from where it landed");
  assert.ok(near(thrownTo(tower, 57.5, [16, 77]), land));
});

test("the correct route never stops on another player who stands still there, and stays correct", () => {
  const f = TEST_FIGHT.fullFight.build("H1", "K7Q2", {});
  // The bait of Test Look Ahead: a plain circle, with the others on spots of their own.
  const si = f.segs.findIndex((x) => x.title === "Test Look Ahead");
  const plain = correctRoute(f).find((x) => x.si === si && x.stepIndex === 1);
  if (!plain) throw new Error("no bait stop");
  // MT stands still on the very spot the route picks.
  const seg = f.segs[si];
  const steps = seg.scene.steps.map((st, j) => (j === 1 ? { ...st, party: { ...st.party, MT: plain.spot } } : st));
  const moved: Fight = { ...f, segs: f.segs.map((x, i) => (i === si ? { ...x, scene: { ...x.scene, steps } } : x)) };
  const stop = correctRoute(moved).find((x) => x.si === si && x.stepIndex === 1);
  if (!stop?.zone) throw new Error("no stop");
  assert.isAtLeast(dist(stop.spot, plain.spot), OFF_OTHERS - 1e-9, "off MT");
  assert.isTrue(inZone(stop.spot, stop.zone), "still in the correct area");
});
