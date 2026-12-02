// The Arena Split in the full fight: its tethers, its rounds and where each one sends you. In a
// file of its own, so it runs beside the other full-fight tests (fight.test.ts).
import { assert } from "vitest";
import { MAJESTIC_PUDDLE, PLATFORM_X } from "../../../../src/data/fights/m11s/attacks";
import { buildFight } from "../../../../src/data/fights/m11s/fight";
import { cactbot, type LineName } from "../../../../src/data/fights/m11s/sources";
import { newFightState, partyRoutesOf } from "../../../../src/lib/fight";
import { stepZone, thrownTo, zoneCenter } from "../../../../src/lib/geometry";
import { partyOf, READY_SLOTS } from "../../../../src/lib/party";
import type { Point } from "../../../../src/types";
import { eachCode } from "../../../codes";
import { buildFight as engineFight, MANY_FIGHTS_TIMEOUT } from "../../../m11s";
import { eachFight, fightTest as test } from "../../../m11sCodes";

const SLOTS = READY_SLOTS;

test("Arena Split: one round with a tether, and you stack for Massive Meteor where round 2 ended", { timeout: MANY_FIGHTS_TIMEOUT }, ({
  fights,
}) => {
  for (const s of SLOTS)
    eachFight(fights(s), (f) => {
      const rounds = f.segs.filter((seg) => seg.drills[0] === "m-split-fire");
      assert.equal(rounds.length, 2);
      assert.deepEqual(
        rounds.map((seg) => /tether/.test(seg.scene.steps[seg.scene.steps.length - 1].q)).sort(),
        [false, true],
        "a tether in one round only",
      );
      const massive = f.segs.find((seg) => seg.title === "Massive Meteor");
      const p = zoneCenter(massive?.scene.steps[0].z ?? { c: [50, 50], r: 0 }),
        side2 = platformOf(rounds[1]);
      assert.ok(side2 === "west" ? p[0] <= PLATFORM_X.west[1] : p[0] >= PLATFORM_X.east[0], `${s} stacks on the ${side2} platform`);
    });
});

test("Arena Split: the tethers swap in the second round", { timeout: MANY_FIGHTS_TIMEOUT }, ({ fights }) => {
  for (const s of SLOTS)
    eachFight(fights(s), (f) => {
      const rounds = f.segs.filter((seg) => seg.drills[0] === "m-split-fire"),
        tethered = rounds.map((seg) => {
          const reveal = seg.scene.steps[seg.scene.steps.length - 1].reveal ?? [],
            cords = reveal.flatMap((o) => (o.t === "tether" ? [o] : []));
          // A tethered player stands at the end of a tether; the others are the markers.
          const party = seg.scene.steps[seg.scene.steps.length - 1].party ?? {};
          const onCord = Object.entries(party).flatMap(([l, p]) =>
            p !== "you" && cords.some((c) => c.x2 === p[0] && c.y2 === p[1]) ? [l] : [],
          );
          return [...(seg.scene.tether ? [s] : []), ...onCord];
        });
      for (const t of tethered) assert.equal(t.length, 4, `${s}: four tethered players each round`);
      assert.deepEqual([...tethered[0], ...tethered[1]].sort(), ["H1", "H2", "M1", "M2", "MT", "OT", "R1", "R2"], `${s}: everyone once`);
      // A tether at the second towers is the second round's tether: the same portal.
      const towers = f.segs.find((seg) => seg.title === "Arena Split: Second Towers");
      assert.deepEqual(towers?.scene.tether?.portal, rounds[1].scene.tether?.portal, `${s}: the second towers' portal`);
    });
});

/** A round's platform and end, from its setup: "You are on the west platform." and, with a
    tether, the end away from its portal; without one, the end you were knocked to. */
const platformOf = (g: { scene: { setup: readonly string[] } }): string =>
  (g.scene.setup.join(" ").match(/on the (west|east) platform/) ?? [])[1] ?? "";
const endOf = (g: { scene: { setup: readonly string[] } }): string => {
  const text = g.scene.setup.join(" "),
    // You walk to the other end when your tower mate stays (firstRound); otherwise you stay where knocked.
    knocked = text.match(/you walk to the (north|south) end/)?.[1] ?? text.match(/knocked to the (north|south) end/)?.[1],
    portal = text.match(/toward the (north|south)\./)?.[1];
  return knocked ?? (portal === "north" ? "south" : "north");
};

test("Arena Split: the towers send you across only for a tether whose portal is on your side", { timeout: MANY_FIGHTS_TIMEOUT }, ({
  fights,
}) => {
  for (const s of SLOTS)
    eachFight(fights(s), (f) => {
      const rounds = f.segs.filter((seg) => seg.drills[0] === "m-split-fire"),
        towers2 = f.segs.find((seg) => seg.title === "Arena Split: Second Towers"),
        home = partyOf(s).lp === 1 ? "west" : "east",
        other = (e: string) => (e === "north" ? "south" : "north"),
        // Your first tower's end: tanks and ranged north, healers and melee south.
        tower = partyOf(s).role === "Tank" || partyOf(s).role === "Ranged" ? "north" : "south";
      if (!towers2) throw new Error("no second towers");
      const [side1, side2] = rounds.map(platformOf),
        [end1, end2] = rounds.map(endOf);
      // A tether ends across from its portal; without one you stay and land at the other end.
      for (const [seg, side] of [
        [rounds[0], side1],
        [rounds[1], side2],
      ] as const) {
        const portal = seg.scene.tether?.portal;
        if (portal) assert.equal(side, portal[0] < 50 ? "east" : "west", `${s}: across from the portal`);
      }
      // Knocked along from your first tower to the other end, unless you walked back (firstRound).
      const walked = /so you walk to the/.test(rounds[0].scene.setup.join(" "));
      if (!rounds[0].scene.tether)
        assert.deepEqual([side1, end1], [home, walked ? tower : other(tower)], `${s}: round 1, knocked along from your first tower`);
      if (!rounds[1].scene.tether) assert.deepEqual([side2, end2], [side1, other(end1)], `${s}: round 2, knocked along from round 1's end`);
      // The second towers are in the quadrant where round 1 ended.
      const p = zoneCenter(stepZone(towers2.scene.steps[0], []) ?? { c: [50, 50], r: 0 });
      assert.equal(p[0] < 50 ? "west" : "east", side1, `${s}: second towers, platform`);
      assert.equal(p[1] < 50 ? "north" : "south", end1, `${s}: second towers, end`);
    });
});

test("Arena Split: each Majestic Meteor puddle goes off at its cactbot hit", () => {
  const rounds = buildFight("H1").segs.filter((seg) => seg.drills[0] === "m-split-fire");
  rounds.forEach((seg, i) => {
    const hits = [1, 2, 3].map((n) => cactbot(`Majestic Meteor ${n}` as LineName, i + 1));
    // With a tether, the first step is the wait for the Fire Breath markers, at their line.
    const k = seg.scene.tether ? 1 : 0;
    if (k) {
      assert.isUndefined(seg.scene.steps[0].drop, `${seg.title}: no puddle while you wait`);
      assert.equal(seg.due[0], cactbot("--Fire Breath Markers--", i + 1), `${seg.title}: wait until the markers`);
    }
    seg.scene.steps.slice(k, k + 3).forEach((st, j) => {
      assert.equal(st.drop, MAJESTIC_PUDDLE, `${seg.title}: puddle ${j + 1}`);
      assert.closeTo(seg.due[k + j] + MAJESTIC_PUDDLE.life, hits[j], 0.05, `${seg.title}: puddle ${j + 1} goes off`);
    });
    assert.isUndefined(seg.scene.steps[k + 3].drop);
  });
});

test("Arena Split: a round 1 tether shows from the first towers, before the knockback", { timeout: MANY_FIGHTS_TIMEOUT }, ({ fights }) => {
  for (const s of SLOTS)
    eachFight(fights(s), (f) => {
      const towers = f.segs.find((seg) => seg.title === "Arena Split: First Towers"),
        round1 = f.segs.find((seg) => seg.title === "Arena Split: Fire Breath");
      if (!towers || !round1) throw new Error("no first towers or round 1");
      // The tether comes before the tower's knockback (its hit) and is the same tether as round 1's.
      assert.isBelow(towers.from, towers.due[0], `${s}: shown before the knockback`);
      assert.deepEqual(towers.scene.tether?.portal, round1.scene.tether?.portal, `${s}: the round 1 tether`);
      assert.include(towers.scene.setup.join(" "), round1.scene.tether ? "You have a tether" : "No tether", s);
    });
});

test("Arena Split: every other player's knockback lands on a platform, at Flatliner and every tower", {
  timeout: MANY_FIGHTS_TIMEOUT,
}, () => {
  // How far in from a platform's edge a landing must be: the towers' own margin (landsWell).
  const MARGIN = 2.5;
  const onPlatform = ([x, y]: Point): boolean =>
    y >= MARGIN && y <= 100 - MARGIN && [PLATFORM_X.west, PLATFORM_X.east].some(([x0, x1]) => x >= x0 + MARGIN && x <= x1 - MARGIN);
  for (const s of SLOTS)
    eachCode(40, (code) => {
      const f = engineFight(s, code);
      const routes = partyRoutesOf(newFightState("watch", f));
      for (const [who, route] of routes)
        for (const st of route.filter((x) => x.knock)) {
          const land = st.knock ? thrownTo(st.knock.from, st.knock.dist, st.p) : st.p;
          assert.ok(onPlatform(land), `${s}: ${f.segs[st.si].title} throws ${who} to (${land.map((v) => v.toFixed(1))})`);
        }
    });
});
