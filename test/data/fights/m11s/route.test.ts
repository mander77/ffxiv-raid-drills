// M11S's own moments on the correct route: its spread gaps, swords, pre-positions, look-ahead,
// knockbacks and weapons. The route's rules for every fight are in test/lib/route.test.ts.
import { assert } from "vitest";
import { M11S } from "../../../../src/data/fights/m11s";
import { PLATFORM_X, rockExplosion } from "../../../../src/data/fights/m11s/attacks";
import { LAST_TETHER_WAIT, METEOR_ROCKS } from "../../../../src/data/fights/m11s/mechanics/meteorain";
import { cactbot } from "../../../../src/data/fights/m11s/sources";
import { newFightState, partyRoutesOf } from "../../../../src/lib/fight";
import { attackHits, dist, inZone, thrownTo } from "../../../../src/lib/geometry";
import { isTank, partyOf, READY_ROLES } from "../../../../src/lib/party";
import { restOf } from "../../../../src/lib/rest";
import { correctRoute, REST_GAP, runnerAt, type Stop, THROW_TIME } from "../../../../src/lib/route";
import type { Fight, Point } from "../../../../src/types";
import { eachFight, MANY_FIGHTS_TIMEOUT, engineFightTest as test } from "../../../fights";
import { near } from "../../../points";

/** Each fight's correct route, worked out once: many tests read it. */
const routes = new WeakMap<Fight, Stop[]>();
const routeOf = (f: Fight): Stop[] => {
  const route = routes.get(f) ?? correctRoute(f);
  routes.set(f, route);
  return route;
};

test("the spread after the puddles goes to the middle of the nearest open gap", { timeout: MANY_FIGHTS_TIMEOUT }, ({ fights }) => {
  for (const role of READY_ROLES)
    eachFight(fights(M11S, role), (f) => {
      const route = routeOf(f);
      f.segs.forEach((seg, si) => {
        const steps = seg.scene.steps,
          j = steps.findIndex((st) => st.question.startsWith("Puddles done. Comet"));
        if (j < 0) return;
        const spread = route.find((st) => st.si === si && st.stepIndex === j),
          last = route.find((st) => st.si === si && st.stepIndex === j - 1);
        if (!spread || !last) throw new Error("missing stops");
        // No long detour: at most as far from the last puddle as the farthest gap, or, for R2 next to
        // a wall, the open spot a spread past another player's gap (up to 24 yalms).
        assert.isBelow(dist(spread.spot, last.spot), 60, `${seg.title}: the spread spot is far from the last puddle`);
      });
    });
});

test("on a sword the route goes to the pocket's best spot, next to the boss", { timeout: MANY_FIGHTS_TIMEOUT }, ({ fights }) => {
  let swords = 0;
  for (const role of READY_ROLES)
    eachFight(fights(M11S, role), (f) => {
      for (const st of routeOf(f)) {
        const stand = f.segs[st.si].scene.steps[st.stepIndex].stand;
        if (!stand) continue;
        swords++;
        assert.isTrue(near(st.spot, stand), `${f.segs[st.si].title} step ${st.stepIndex + 1}`);
      }
    });
  assert.isAbove(swords, 0, "the fights have swords");
});

test("the fight has quiet stretches, and only Void Stardust, Massive Meteor and a tank's last tethers pre-position", {
  timeout: MANY_FIGHTS_TIMEOUT,
}, ({ fights }) => {
  for (const role of READY_ROLES)
    eachFight(fights(M11S, role), (f) => {
      const moves = routeOf(f).filter((st) => !st.lookAhead);
      const quiet = moves.filter((st, k) => !k || st.showTime - moves[k - 1].hitTime >= REST_GAP).length;
      assert.isAbove(quiet, 2, "the fight has quiet stretches");
      // The first Void Stardust starts with the first puddle north of the boss, and the second at
      // his butt; Massive Meteor stacks where the party waits, in close. So the player
      // pre-positions on the first spot. Before Meteorain's last tethers a tank waits in max melee
      // (LAST_TETHER_WAIT). Other mechanics have no pre-position of their own.
      for (const st of moves) {
        const title = f.segs[st.si].title,
          first = moves.find((m) => m.si === st.si);
        if (title.startsWith("Void Stardust") || title === "Massive Meteor") assert.deepEqual(st.pre, first?.spot, title);
        else if (title === "Meteorain: Last Line Stack" && isTank(role)) assert.deepEqual(st.pre, LAST_TETHER_WAIT[role], title);
        else assert.isUndefined(st.pre, title);
      }
    });
});

test("a look-ahead step has an answer, but the runner does not go there", { timeout: MANY_FIGHTS_TIMEOUT }, ({ fights }) => {
  for (const role of READY_ROLES)
    eachFight(fights(M11S, role), (f) => {
      const route = routeOf(f),
        si = f.segs.findIndex((seg) => seg.drills.includes("m-void"));
      const pick = route.find((st) => st.si === si && st.stepIndex === 0),
        puddle = route.find((st) => st.si === si && st.stepIndex === 1);
      if (!pick || !puddle) throw new Error("missing Void Stardust stops");
      assert.isTrue(pick.lookAhead, "the weapon pick is a look-ahead");
      // From the moment the mechanic shows until the first puddle drops, the runner never goes to
      // the weapon, and its target is the first puddle spot (north, by A), never the weapon.
      for (let t = pick.showTime; t < puddle.hitTime; t += 0.25) {
        const r = runnerAt(route, t, restOf(f, f.role));
        assert.isAbove(dist(r.at, pick.spot), 8, `at ${t.toFixed(2)} s the runner is on the weapon`);
        assert.equal(r.target, puddle, `at ${t.toFixed(2)} s the target is not the first puddle`);
      }
      assert.isTrue(near(runnerAt(route, puddle.hitTime, restOf(f, f.role)).at, puddle.spot), "on the first puddle spot when it drops");
    });
});

test("in the full fight, Flatliner and every Arena Split tower throw the runner onto a platform", { timeout: MANY_FIGHTS_TIMEOUT }, ({
  fights,
}) => {
  for (const role of READY_ROLES)
    eachFight(fights(M11S, role), (f) => {
      const knocks = routeOf(f).filter((st) => st.knock);
      assert.equal(knocks.length, 4, `${role}: Flatliner, the first towers, the second towers and Arcadion Avalanche`);
      for (const st of knocks) {
        const at = runnerAt(routeOf(f), st.hitTime + THROW_TIME + 0.01, restOf(f, f.role)).at,
          onPlatform = at[1] >= 0 && at[1] <= 100 && (at[0] <= 35 ? at[0] >= -15 : at[0] >= 65 && at[0] <= 115);
        assert.ok(onPlatform, `${role}: lands on a platform at (${at.map((v) => v.toFixed(1))})`);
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
  for (const role of READY_ROLES)
    eachFight(fights(M11S, role), (f) => {
      for (const [who, route] of partyRoutesOf(newFightState("watch", f)))
        for (const st of route.filter((x) => x.knock)) {
          const land = st.knock ? thrownTo(st.knock.from, st.knock.dist, st.spot) : st.spot;
          assert.ok(onPlatform(land), `${role}: ${f.segs[st.si].title} throws ${who} to (${land.map((v) => v.toFixed(1))})`);
        }
    });
});

test("after each tower's throw, the next round's puddles go toward your end: where you landed, or where you walked", {
  timeout: MANY_FIGHTS_TIMEOUT,
}, ({ fights }) => {
  for (const role of READY_ROLES)
    eachFight(fights(M11S, role), (f) => {
      const route = routeOf(f),
        rounds = f.segs.filter((seg) => seg.drills[0] === "m-split-fire"),
        throws = route.filter((st) => st.knock && f.segs[st.si].drills[0] !== "m-split-line").slice(0, 2);
      throws.forEach((st, r) => {
        const at = runnerAt(route, st.hitTime + THROW_TIME + 0.01, restOf(f, f.role)).at,
          setup = rounds[r].scene.setup.join(" "),
          side = setup.match(/on the (west|east) platform/)?.[1],
          // The round's puddles run toward its end: the second puddle's spot shows which way.
          k = rounds[r].scene.steps.findIndex((st) => st.drop),
          first = route.find((x) => x.si === f.segs.indexOf(rounds[r]) && x.stepIndex === k),
          second = route.find((x) => x.si === f.segs.indexOf(rounds[r]) && x.stepIndex === k + 1);
        if (!first || !second) throw new Error("no puddles");
        assert.equal(at[0] < 50 ? "west" : "east", side, `${role} round ${r + 1}: thrown onto the round's platform`);
        // With no tether for you and your tower mate, one of you walks back to the other end.
        const walked = /so you walk to the/.test(setup),
          landedNorth = at[1] < 50,
          puddlesNorth = second.spot[1] < first.spot[1];
        assert.equal(puddlesNorth, walked ? !landedNorth : landedNorth, `${role} round ${r + 1}: the puddles go toward your end`);
      });
    });
});

test("the watched run shows no Ultimate Trophy Weapons spot before its weapon spawns", { timeout: MANY_FIGHTS_TIMEOUT }, ({ fights }) => {
  for (const role of READY_ROLES)
    eachFight(fights(M11S, role), (f) => {
      const route = routeOf(f);
      const si = f.segs.findIndex((seg) => seg.title === "Ultimate Trophy Weapons");
      const spawns = f.segs[si].spawns ?? [];
      assert.lengthOf(spawns, 6);
      for (const st of route.filter((x) => x.si === si)) assert.isAtLeast(st.showTime, spawns[st.stepIndex], `weapon ${st.stepIndex + 1}`);
      const before = runnerAt(route, spawns[0] - 0.05, restOf(f, f.role)).target;
      assert.isFalse(before?.si === si, "the first weapon's spot shows before it spawns");
    });
});

test("Watch the Correct Moves stands on your side before Flatliner, and it throws you to your lineup spot", {
  timeout: MANY_FIGHTS_TIMEOUT,
}, ({ fights }) => {
  for (const role of READY_ROLES)
    eachFight(fights(M11S, role), (f) => {
      const si = f.segs.findIndex((seg) => seg.drills[0] === "m-split-line"),
        seg = f.segs[si],
        route = routeOf(f),
        [flatliner, lineup] = [0, 1].map((j) => seg.scene.steps[j].zone),
        west = partyOf(role).lp === 1;
      if (!flatliner || !lineup) throw new Error("the lineup steps have no zone");
      const before = runnerAt(route, seg.due[0] - 0.01, restOf(f, f.role)).at,
        after = runnerAt(route, seg.due[0] + THROW_TIME + 0.01, restOf(f, f.role)).at;
      assert.ok(inZone(before, flatliner), `${role}: before Flatliner at (${before.map((v) => v.toFixed(1))})`);
      assert.equal(before[0] < 50, west, `${role}: on your own side of the boss`);
      assert.ok(inZone(after, lineup), `${role}: thrown to the lineup spot, at (${after.map((v) => v.toFixed(1))})`);
    });
});

test("Watch the Correct Moves is clear of the NE rock when it explodes after the second Line Stack", { timeout: MANY_FIGHTS_TIMEOUT }, ({
  fights,
}) => {
  // The broken NE rock explodes at cactbot's first Meteorain "Explosion" (BossMod ExplosionComet).
  const at = cactbot("Explosion", 3),
    blast = rockExplosion(METEOR_ROCKS.ne);
  for (const role of READY_ROLES)
    eachFight(fights(M11S, role), (f) => {
      const p = runnerAt(routeOf(f), at, restOf(f, f.role)).at;
      assert.isFalse(attackHits(blast, p), `${role}: at (${p.map((v) => v.toFixed(1))}) as the NE rock explodes`);
    });
});
