// The made-up test fight gives the engine every optional part it reads, so the engine tests that
// loop over ENGINE_FIGHTS check each part on a second fight, not only on M11S. A part these
// tests find missing would leave those loops with nothing to check.
import { describe, expect, test } from "vitest";
import { READY_ROLES } from "../../src/lib/party";
import { buildPattern } from "../../src/lib/practice";
import type { Choices, Fight, FightSeg, Scene, Step } from "../../src/types";
import { CODES } from "../codes";
import { everyPickOf } from "../fights";
import { TEST_FIGHT } from "./testFight";

const build = (role: "H1" | "MT"): Fight => TEST_FIGHT.fullFight.build(role, "K7Q2", TEST_FIGHT.fullFight.random);

/** The names of the optional fields of T. */
// TS note: a mapped type walks over the keys of T. `Partial<Pick<T, K>> extends Pick<T, K>` holds
// only when K may be left out, so the result is the union of T's optional keys, like
// "zoneFrom" | "drop" | ...
type OptionalKeys<T> = { [K in keyof T]-?: Partial<Pick<T, K>> extends Pick<T, K> ? K : never }[keyof T];

/** Every optional field of a step, a scene and a segment. `satisfies` makes the type check fail
    when a field is added to the shared types and not here, so a new field must be used by the test
    fight too. */
// TS note: `satisfies` checks an object against a type without changing the object's own type.
// A missing key, or a key the type does not have, is a type error.
const STEP_FIELDS = {
  zone: true,
  zoneFrom: true,
  drop: true,
  bait: true,
  lookAhead: true,
  facing: true,
  stand: true,
  clearDrops: true,
  puddlesOff: true,
  knock: true,
  reveal: true,
  revealOnSpot: true,
  hits: true,
  whyNot: true,
  cue: true,
  leave: true,
  party: true,
  early: true,
  partyKnock: true,
  spread: true,
} satisfies Record<OptionalKeys<Step>, true>;
const SCENE_FIELDS = {
  ordered: true,
  boss: true,
  bossByStep: true,
  platforms: true,
  spawning: true,
  tethers: true,
  headMark: true,
  party: true,
} satisfies Record<OptionalKeys<Scene>, true>;
const SEG_FIELDS = {
  turn: true,
  jumps: true,
  spawns: true,
  pre: true,
  partyPre: true,
  firstHit: true,
  lastHits: true,
  tethers: true,
} satisfies Record<OptionalKeys<FightSeg>, true>;

/** Every full fight of the test fight: each pick's every value, for a tank and a healer. */
const FIGHTS: readonly Fight[] = (["MT", "H1"] as const).flatMap((role) =>
  [TEST_FIGHT.fullFight.random, ...everyPickOf(TEST_FIGHT)].map((choices) => TEST_FIGHT.fullFight.build(role, "K7Q2", choices)),
);
const SEGS: readonly FightSeg[] = FIGHTS.flatMap((f) => [...f.segs, ...(f.crowd ?? [])]);
/** Every scene: each full fight's, and each Practice mechanic's for every role and code. */
const SCENES: readonly Scene[] = [
  ...SEGS.map((seg) => seg.scene),
  ...TEST_FIGHT.drills.flatMap((d) => READY_ROLES.flatMap((role) => CODES.map((code) => buildPattern(d, role, code).scene))),
];
const STEPS: readonly Step[] = SCENES.flatMap((sc) => sc.steps);

describe.each([
  ["step", STEPS, Object.keys(STEP_FIELDS)],
  ["scene", SCENES, Object.keys(SCENE_FIELDS)],
  ["segment", SEGS, Object.keys(SEG_FIELDS)],
] as const)("the test fight uses every optional field of a %s", (_kind, items, fields) => {
  // Reflect.get reads a field by its name, as item[field] would.
  test.each(fields)("%s", (field) => {
    expect(items.some((item: object) => Reflect.get(item, field) !== undefined)).toBe(true);
  });
});

/** The parts of a mechanic that are a value of a field, not the field itself, and how to find one. */
const PARTS: readonly [string, (seg: FightSeg) => unknown][] = [
  ["a pre-position the party goes to with you", (seg) => seg.pre && seg.scene.steps.find((st) => st.party)?.party?.MT === "you"],
  ["an arena turned a quarter or more", (seg) => seg.quarterTurns !== 0],
  ["a free-for-all spread", (seg) => seg.scene.steps.some((st) => st.spread?.freeForAll)],
  ["your tether", (seg) => seg.scene.tethers?.you],
  ["a tether a player takes", (seg) => seg.scene.tethers?.take],
  ["the other players' tethers", (seg) => seg.scene.tethers?.party],
  ["tethers that resolve at a step's hit", (seg) => seg.scene.tethers?.resolveStep != null],
];

test.each(PARTS)("the test fight has %s", (_name, part) => {
  expect(build("H1").segs.some((seg) => part(seg))).toBe(true);
});

test("the test fight has a pick, and a Practice mechanic with variants, a turn and random parts", () => {
  expect(TEST_FIGHT.fullFight.rows.length).toBeGreaterThan(0);
  expect(TEST_FIGHT.drills.some((d) => d.variants)).toBe(true);
  expect(TEST_FIGHT.drills.some((d) => d.rotate)).toBe(true);
  expect(TEST_FIGHT.drills.some((d) => d.random)).toBe(true);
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

test("each random part of the test fight rolls from its own seed: a picked side keeps the dodge's own roll", () => {
  /** The tank who goes early in the test dodge, for a code and picks. */
  const earlyTank = (code: string, choices: Choices): string | undefined =>
    TEST_FIGHT.fullFight
      .build("H1", code, choices)
      .segs.find((seg) => seg.title === "Test Dodge")
      ?.scene.steps[0].early?.join();
  for (const code of CODES) {
    // A side picked rolls nothing for the side, so with one stream it would move the tank's roll.
    const tanks = [TEST_FIGHT.fullFight.random, ...everyPickOf(TEST_FIGHT)].map((choices) => earlyTank(code, choices));
    expect(new Set(tanks).size, code).toBe(1);
  }
  // The roll still matters: the codes give both tanks.
  expect(new Set(CODES.map((code) => earlyTank(code, TEST_FIGHT.fullFight.random)))).toEqual(new Set(["MT", "OT"]));
});
