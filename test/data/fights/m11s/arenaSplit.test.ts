// The Arena Split: its rounds, its tethers and where each one sends you, in Practice and in the
// full fight. The fights come from the fightTest fixture, built once for the whole file.
// A tethered player stretches their tether across the arena (the owner, 2026-12-03): a portal in
// the south half means a spot at the north end, and the other way round. A spot at the portal's
// own end is incorrect, even where the tether would be long enough.
import { assert } from "vitest";
import { M11S } from "../../../../src/data/fights/m11s";
import { MAJESTIC_PUDDLE, PLATFORM_X } from "../../../../src/data/fights/m11s/attacks";
import { drillById } from "../../../../src/data/fights/m11s/drills";
import { lineupPlan, type SplitEnd, type SplitHalf, type SplitSide, splitRound } from "../../../../src/data/fights/m11s/mechanics/split";
import { cactbot, type LineName } from "../../../../src/data/fights/m11s/sources";
import { inZone, zoneCenter } from "../../../../src/lib/geometry";
import { partyOf, READY_ROLES } from "../../../../src/lib/party";
import { stepZone } from "../../../../src/lib/scoring";
import type { Point, Role, Scene, StepResult } from "../../../../src/types";
import { eachOf, fixedCodes } from "../../../codes";
import { eachFight, MANY_FIGHTS_TIMEOUT } from "../../../fights";
import { fightTest as test } from "../../../m11sCodes";
import { rolesOf } from "../../../roles";

test("Arena Split: one round with a tether, and you stack for Massive Meteor where round 2 ended", { timeout: MANY_FIGHTS_TIMEOUT }, ({
  fights,
}) => {
  for (const role of READY_ROLES)
    eachFight(fights(role), (f) => {
      const rounds = f.segs.filter((seg) => seg.drills[0] === "m-split-fire");
      assert.equal(rounds.length, 2);
      assert.deepEqual(
        rounds.map((seg) => /tether/.test(seg.scene.steps[seg.scene.steps.length - 1].question)).sort(),
        [false, true],
        "a tether in one round only",
      );
      const massive = f.segs.find((seg) => seg.title === "Massive Meteor");
      const p = zoneCenter(massive?.scene.steps[0].zone ?? { c: [50, 50], r: 0 }),
        side2 = platformOf(rounds[1]);
      assert.ok(side2 === "west" ? p[0] <= PLATFORM_X.west[1] : p[0] >= PLATFORM_X.east[0], `${role} stacks on the ${side2} platform`);
    });
});

test("Arena Split: the tethers swap in the second round", { timeout: MANY_FIGHTS_TIMEOUT }, ({ fights }) => {
  for (const role of READY_ROLES)
    eachFight(fights(role), (f) => {
      const rounds = f.segs.filter((seg) => seg.drills[0] === "m-split-fire"),
        tethered = rounds.map((seg) => [...(seg.scene.tethers?.you ? [role] : []), ...Object.keys(seg.scene.tethers?.party ?? {})]);
      for (const t of tethered) assert.equal(t.length, 4, `${role}: four tethered players each round`);
      assert.deepEqual([...tethered[0], ...tethered[1]].sort(), ["H1", "H2", "M1", "M2", "MT", "OT", "R1", "R2"], `${role}: everyone once`);
      // The tethers come with the towers: each tower mechanic has its round's tethers, on the same portals.
      const first = f.segs.find((seg) => seg.title === "Arena Split: First Towers"),
        towers = f.segs.find((seg) => seg.title === "Arena Split: Second Towers");
      assert.deepEqual(first?.scene.tethers?.you?.portal, rounds[0].scene.tethers?.you?.portal, `${role}: the first towers' portal`);
      assert.deepEqual(towers?.scene.tethers?.you?.portal, rounds[1].scene.tethers?.you?.portal, `${role}: the second towers' portal`);
      assert.deepEqual(first?.scene.tethers?.party, rounds[0].scene.tethers?.party, `${role}: the first towers' other tethers`);
      assert.deepEqual(towers?.scene.tethers?.party, rounds[1].scene.tethers?.party, `${role}: the second towers' other tethers`);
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
  for (const role of READY_ROLES)
    eachFight(fights(role), (f) => {
      const rounds = f.segs.filter((seg) => seg.drills[0] === "m-split-fire"),
        towers2 = f.segs.find((seg) => seg.title === "Arena Split: Second Towers"),
        home = partyOf(role).lp === 1 ? "west" : "east",
        other = (e: string) => (e === "north" ? "south" : "north"),
        // Your first tower's end: tanks and ranged north, healers and melee south.
        tower = partyOf(role).jobType === "Tank" || partyOf(role).jobType === "Ranged" ? "north" : "south";
      if (!towers2) throw new Error("no second towers");
      const [side1, side2] = rounds.map(platformOf),
        [end1, end2] = rounds.map(endOf);
      // A tether ends across from its portal; without one you stay and land at the other end.
      for (const [seg, side] of [
        [rounds[0], side1],
        [rounds[1], side2],
      ] as const) {
        const portal = seg.scene.tethers?.you?.portal;
        if (portal) assert.equal(side, portal[0] < 50 ? "east" : "west", `${role}: across from the portal`);
      }
      // Knocked along from your first tower to the other end, unless you walked back (firstRound).
      const walked = /so you walk to the/.test(rounds[0].scene.setup.join(" "));
      if (!rounds[0].scene.tethers?.you)
        assert.deepEqual([side1, end1], [home, walked ? tower : other(tower)], `${role}: round 1, knocked along from your first tower`);
      if (!rounds[1].scene.tethers?.you)
        assert.deepEqual([side2, end2], [side1, other(end1)], `${role}: round 2, knocked along from round 1's end`);
      // The second towers are in the quadrant where round 1 ended.
      const p = zoneCenter(stepZone(towers2.scene.steps[0], []) ?? { c: [50, 50], r: 0 });
      assert.equal(p[0] < 50 ? "west" : "east", side1, `${role}: second towers, platform`);
      assert.equal(p[1] < 50 ? "north" : "south", end1, `${role}: second towers, end`);
    });
});

test("Arena Split: each Majestic Meteor puddle goes off at its cactbot hit", { timeout: MANY_FIGHTS_TIMEOUT }, ({ fights }) => {
  eachFight(fights("H1"), (f) => {
    f.segs
      .filter((seg) => seg.drills[0] === "m-split-fire")
      .forEach((seg, i) => {
        const hits = [1, 2, 3].map((n) => cactbot(`Majestic Meteor ${n}` as LineName, i + 1));
        // With a tether, the first step is the wait for the Fire Breath markers, at their line.
        const k = seg.scene.tethers?.you ? 1 : 0;
        if (k) {
          assert.isUndefined(seg.scene.steps[0].drop, `${seg.title}: no puddle while you wait`);
          assert.equal(seg.due[0], cactbot("--Fire Breath Markers--", i + 1), `${seg.title}: wait until the markers`);
        }
        seg.scene.steps.slice(k, k + 3).forEach((st, j) => {
          assert.deepEqual(st.drop, MAJESTIC_PUDDLE, `${seg.title}: puddle ${j + 1}`);
          assert.closeTo(seg.due[k + j] + MAJESTIC_PUDDLE.life, hits[j], 0.05, `${seg.title}: puddle ${j + 1} goes off`);
        });
        assert.isUndefined(seg.scene.steps[k + 3].drop);
      });
  });
});

test("Arena Split: a round 1 tether shows from the first towers, before the knockback", { timeout: MANY_FIGHTS_TIMEOUT }, ({ fights }) => {
  for (const role of READY_ROLES)
    eachFight(fights(role), (f) => {
      const towers = f.segs.find((seg) => seg.title === "Arena Split: First Towers"),
        round1 = f.segs.find((seg) => seg.title === "Arena Split: Fire Breath");
      if (!towers || !round1) throw new Error("no first towers or round 1");
      // The tether comes before the tower's knockback (its hit) and is the same tether as round 1's.
      assert.isBelow(towers.from, towers.due[0], `${role}: shown before the knockback`);
      assert.deepEqual(towers.scene.tethers?.you?.portal, round1.scene.tethers?.you?.portal, `${role}: the round 1 tether`);
      assert.include(towers.scene.setup.join(" "), round1.scene.tethers?.you ? "You have a tether" : "No tether", role);
    });
});

/** The end of the arena a point is in: north above the middle, south below it. */
const endAt = (p: Point): SplitEnd => (p[1] < 50 ? "north" : "south");
const opposite = (e: SplitEnd): SplitEnd => (e === "north" ? "south" : "north");
/** Every point of the arena's floor, one unit apart, to read a zone's whole area. */
const GRID: Point[] = Array.from({ length: 101 * 101 }, (_x, i): Point => [i % 101, Math.floor(i / 101)]);

/** In a round of tethers, when they resolve: your correct area and every other tethered player's
    spot are at the end opposite their portal, and no correct spot is at the portal's end. */
function assertCrossed(sc: Scene, role: Role, what: string): void {
  const k = sc.tethers?.resolveStep;
  if (k === undefined) throw new Error(`${what}: the tethers never resolve`);
  // Answer each step before it at its shown spot, as the moving marker does.
  const results: StepResult[] = [];
  for (const st of sc.steps.slice(0, k)) {
    const z = stepZone(st, results);
    if (!z) throw new Error(`${what}: ${st.question} has no zone`);
    const p = zoneCenter(z);
    results.push({ spot: p, correct: true, zone: z, drop: st.drop ? p : null });
  }
  const step = sc.steps[k];
  if (sc.tethers?.you) {
    const z = stepZone(step, results);
    if (!z) throw new Error(`${what}: the tether step has no zone`);
    const across = opposite(endAt(sc.tethers?.you.portal)),
      inside = GRID.filter((p) => inZone(p, z));
    assert.isAbove(inside.length, 0, `${what}: a correct spot is left`);
    assert.ok(
      inside.every((p) => endAt(p) === across),
      `${what}: ${role}'s portal is at the ${endAt(sc.tethers?.you.portal)} end, so every correct spot is at the ${across} end`,
    );
  }
  for (const [who, portal] of Object.entries(sc.tethers?.party ?? {})) {
    const p = step.party?.[who as Role];
    if (!Array.isArray(p)) throw new Error(`${what}: ${who} has no spot when the tethers resolve`);
    assert.equal(endAt(p as Point), opposite(endAt(portal)), `${what}: ${who} stretches across from their portal`);
  }
}

const SIDES: SplitSide[] = ["west", "east"],
  ENDS: SplitEnd[] = ["north", "south"],
  HALVES: SplitHalf[] = ["inner", "outer"];

test("Arena Split: each tether stretches across, at the end opposite its portal, in every round", { timeout: MANY_FIGHTS_TIMEOUT }, () => {
  for (const role of rolesOf(M11S, "m-split-fire"))
    for (const side of SIDES)
      for (const end of ENDS)
        for (const covered of HALVES)
          for (const tether of [true, false])
            for (const endsSide of SIDES) {
              const sc = splitRound(role, { tether, side, end, covered, endsSide, plan: lineupPlan(role, tether, { side, end }) });
              assertCrossed(sc, role, `${role} ${side} ${end} ${covered} ${tether ? "tether" : "marker"} ${endsSide}`);
            }
});

test("Arena Split: Practice's Fire Breath stretches every tether across, for every role", { timeout: MANY_FIGHTS_TIMEOUT }, () => {
  const d = drillById("m-split-fire");
  for (const role of rolesOf(M11S, d.id))
    for (const variant of d.variants ?? [null])
      eachOf(fixedCodes(40), (code) => assertCrossed(d.build(role, variant), role, `${role} ${variant} ${code}`));
});

test("Arena Split: the full fight stretches every tether across, in both rounds", { timeout: MANY_FIGHTS_TIMEOUT }, ({ fights }) => {
  // Many fights share a round: each different round is read once (its zones' whole areas take time).
  const checked = new Set<string>();
  for (const role of rolesOf(M11S, "m-split-fire"))
    eachFight(fights(role), (f) => {
      const rounds = f.segs.filter((seg) => seg.drills[0] === "m-split-fire");
      assert.equal(rounds.length, 2, role);
      for (const [i, seg] of rounds.entries()) {
        const key = `${role} ${JSON.stringify(seg.scene)}`;
        if (checked.has(key)) continue;
        checked.add(key);
        assertCrossed(seg.scene, role, `${role} round ${i + 1}`);
      }
    });
});
