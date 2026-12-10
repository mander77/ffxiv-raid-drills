// The made-up test fight gives the engine every optional part it reads, so the engine tests that
// loop over ENGINE_FIGHTS check each part on a second fight, not only on M11S. A part these
// tests find missing would leave those loops with nothing to check.
import { expect, test } from "vitest";
import type { Fight, FightSeg } from "../../src/types";
import { TEST_FIGHT } from "./testFight";

const build = (role: "H1" | "MT"): Fight => TEST_FIGHT.fullFight.build(role, "K7Q2", TEST_FIGHT.fullFight.random);

/** Each optional part of a mechanic, and how to find it on a segment. */
const PARTS: readonly [string, (seg: FightSeg) => unknown][] = [
  ["a pre-position", (seg) => seg.pre],
  ["a pre-position the party goes to with you", (seg) => seg.pre && seg.scene.steps.find((st) => st.party)?.party?.MT === "you"],
  ["a boss turn", (seg) => seg.turn],
  ["the times of a taken tether", (seg) => seg.tethers],
  ["a Look Ahead step", (seg) => seg.scene.steps.some((st) => st.lookAhead)],
  ["a step whose tell is the boss's facing", (seg) => seg.scene.steps.some((st) => st.facing)],
  ["a bait", (seg) => seg.scene.steps.some((st) => st.bait)],
  ["a free-for-all spread", (seg) => seg.scene.steps.some((st) => st.spread?.freeForAll)],
  ["a head marker", (seg) => seg.scene.headMark],
  ["your tether", (seg) => seg.scene.tethers?.you],
  ["a tether a player takes", (seg) => seg.scene.tethers?.take],
  ["the other players' tethers", (seg) => seg.scene.tethers?.party],
  ["tethers that resolve at a step's hit", (seg) => seg.scene.tethers?.resolve != null],
];

test.each(PARTS)("the test fight has %s", (_name, part) => {
  expect(build("H1").segs.some((seg) => part(seg))).toBe(true);
});

test("the test fight has rocks, a split arena with two mechanics in a row on it, and a crowd mechanic", () => {
  const f = build("H1");
  expect(f.rocks?.length).toBeGreaterThan(0);
  expect(f.rockR).toBeGreaterThan(0);
  expect(TEST_FIGHT.arena.split).toBeDefined();
  expect(f.platforms?.split).toBeDefined();
  expect(f.segs.some((seg, si) => seg.scene.platforms && f.segs[si - 1]?.scene.platforms && !seg.scene.party?.start)).toBe(true);
  // The tank buster: the tanks play it, and for the others it is a crowd mechanic.
  expect(f.crowd?.map((seg) => seg.title)).toEqual(["Test Buster"]);
  expect(build("MT").segs.map((seg) => seg.title)).toContain("Test Buster");
  expect(build("MT").crowd).toEqual([]);
});

test("the test fight gives its mechanics out of time order, and a Practice scene with your own mark", () => {
  // The tank buster is first in the build's list, and last in time: test/lib/fightBuild.test.ts
  // checks that finishFight sorts it.
  expect(build("MT").segs.map((seg) => seg.title)).toContain("Test Buster");
  expect(TEST_FIGHT.drills.some((d) => d.build("MT", null).overlays.some((o) => o.t === "mark" && o.label === "MT"))).toBe(true);
});

test("the test fight has a mechanic whose kind differs for one job type", () => {
  expect(TEST_FIGHT.drills.some((d) => d.kindFor)).toBe(true);
});

test("the test fight has a hit of each kind", () => {
  expect(new Set(build("H1").hits.map((h) => h.kind))).toEqual(new Set(["raid", "tank", "shared", "enrage", "aoe"]));
});
