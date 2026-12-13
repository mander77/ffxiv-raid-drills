// The mechanic library against the sources of every fight: M11S, and M10S, the draft fight. Each
// ability whose BossMod component has a builder either has a shape the builder takes, or has no
// shape at all (the boss's own cast, beside the ability that hits), which the builder refuses by
// name. So a new fight's abilities fit the builders with no new code.
import { assert, test } from "vitest";
import * as M10S from "../../../src/data/fights/m10s/source.gen";
import * as M11S from "../../../src/data/fights/m11s/source.gen";
import { type BossmodShape, standardAttacks } from "../../../src/lib/attacks";
import { type BuilderName, buildersOf } from "../../../src/lib/mechanics/components";
import { lineOfSightAOE } from "../../../src/lib/mechanics/lineOfSightAOE";
import { drawn, radiusOf } from "../../../src/lib/mechanics/part";
import { raidwideCast, raidwideCastDelay, raidwideInstant } from "../../../src/lib/mechanics/unavoidableDamage";

const FIGHTS = [
  ["m10s", M10S],
  ["m11s", M11S],
] as const;

/** The builders of an ability, from its BossMod components. */
const buildersFor = (a: { components?: readonly string[] }): BuilderName[] => (a.components ?? []).flatMap(buildersOf);

/** An ability with no shape to draw. */
const shapeless = (a: BossmodShape): boolean => a.shape === "single-target" || a.shape === "unknown";

test.each(FIGHTS)("%s: every stack, spread and tower with a shape is a circle", (_id, gen) => {
  const kit = standardAttacks(gen.BOSSMOD_ARENA_HALF);
  let found = 0;
  for (const [name, ability] of Object.entries(gen.BOSSMOD_ABILITIES)) {
    const builders = buildersFor(ability).filter((b) => b === "stack" || b === "spread" || b === "towers");
    for (const builder of builders) {
      if (shapeless(ability)) assert.throws(() => radiusOf(kit, ability, builder), "not a circle", name);
      else {
        assert.isAbove(radiusOf(kit, ability, builder), 0, name);
        found++;
      }
    }
  }
  assert.isAbove(found, 0, "the fight has such abilities");
});

test.each(FIGHTS)("%s: every AOE with a shape draws through its builder", (_id, gen) => {
  const kit = standardAttacks(gen.BOSSMOD_ARENA_HALF);
  let found = 0;
  for (const [name, ability] of Object.entries(gen.BOSSMOD_ABILITIES)) {
    for (const builder of buildersFor(ability).filter((b) => b.endsWith("AOEs"))) {
      if (shapeless(ability)) assert.throws(() => drawn(kit, ability, { at: [50, 50] }, builder), "no shape to draw", name);
      else {
        assert.isAbove(drawn(kit, ability, { at: [50, 50] }, builder).length, 0, name);
        found++;
      }
    }
  }
  assert.isAbove(found, 0, "the fight has such abilities");
});

test("every Wild Charge and Line Stack with a shape is a rect, and every Shared Tank Buster draws", () => {
  const found: Record<string, string[]> = { wildCharge: [], lineStack: [], sharedTankbuster: [] };
  for (const [id, gen] of FIGHTS) {
    const kit = standardAttacks(gen.BOSSMOD_ARENA_HALF);
    for (const [name, ability] of Object.entries(gen.BOSSMOD_ABILITIES)) {
      if (shapeless(ability)) continue;
      for (const builder of buildersFor(ability)) {
        if (builder === "wildCharge" || builder === "lineStack") assert.equal(ability.shape, "rect", name);
        else if (builder === "sharedTankbuster") assert.isAbove(drawn(kit, ability, { at: [50, 50] }, builder).length, 0, name);
        else continue;
        found[builder].push(`${id} ${name}`);
      }
    }
  }
  // No fight builds proteans on BossMod's protean component yet: M11S's scythe draws them by shape.
  assert.deepEqual(found, {
    wildCharge: ["m11s GreatWallOfFireRect", "m11s FearsomeFireballCharge"],
    lineStack: ["m11s GreatWallOfFireRect", "m11s FearsomeFireballCharge"],
    sharedTankbuster: ["m10s HotImpact1", "m10s HotImpact2"],
  });
});

test.each(FIGHTS)("%s: every bait with a shape draws through baitAway", (_id, gen) => {
  const kit = standardAttacks(gen.BOSSMOD_ARENA_HALF);
  let found = 0;
  for (const [name, ability] of Object.entries(gen.BOSSMOD_ABILITIES)) {
    if (shapeless(ability) || !buildersFor(ability).includes("baitAway")) continue;
    assert.isAbove(drawn(kit, ability, { at: [50, 50] }, "baitAway").length, 0, name);
    found++;
  }
  assert.isAbove(found, 0, "the fight has such abilities");
});

test("a voidzone's radius and a knockback's distance come from the fight's sources, not from an ability", () => {
  // BossMod gives a voidzone a radius and a knockback a distance, apart from the ability that
  // casts it: M11S's are in BOSSMOD_VOIDZONES and BOSSMOD_SPLIT. Atomic Impact's puddle is the
  // one voidzone left at a cast, the size of its ability.
  assert.equal(M11S.BOSSMOD_VOIDZONES.Maelstrom.radius, 4);
  assert.isAbove(M11S.BOSSMOD_SPLIT.towerKnockback, 0);
  assert.isAbove(M11S.BOSSMOD_SPLIT.flatlinerKnockback, 0);
  assert.include(M11S.BOSSMOD_ABILITIES.AtomicImpact.components, "VoidzoneAtCastTarget");
  for (const gen of [M10S, M11S])
    for (const [name, a] of Object.entries(gen.BOSSMOD_ABILITIES))
      if (buildersFor(a).includes("knockback")) assert.notEqual(a.shape, "unknown", name);
});

test("every raidwide of the fights' sources is taken by its builder", () => {
  const BUILD = { raidwideCast, raidwideInstant, raidwideCastDelay } as const;
  let found = 0;
  for (const [id, gen] of FIGHTS)
    for (const [name, ability] of Object.entries(gen.BOSSMOD_ABILITIES))
      for (const builder of buildersFor(ability)) {
        if (!(builder in BUILD)) continue;
        const given = { name: `${id} ${name}`, note: "", ability, time: 1, hits: [{ time: 1, name }] };
        assert.include(BUILD[builder as keyof typeof BUILD](given).cats, "raid", name);
        found++;
      }
  assert.isAbove(found, 10);
});

test("every line of sight hit reaches the whole arena from the boss", () => {
  const kit = standardAttacks(M11S.BOSSMOD_ARENA_HALF);
  const shockwave = M11S.BOSSMOD_ABILITIES.Shockwave;
  assert.include(buildersFor(shockwave), "lineOfSightAOE");
  const part = lineOfSightAOE(kit, { ability: shockwave, from: [50, 50], blocker: { at: [40, 60], radius: M11S.BOSSMOD_LOS.cometRadius } });
  assert.equal(part.hits.length, 1);
});

test("the fights' towers, stacks and spreads are found by their component", () => {
  const of = (gen: typeof M10S | typeof M11S, builder: string): string[] =>
    Object.entries(gen.BOSSMOD_ABILITIES)
      .filter(([, a]) => a.shape === "circle" && buildersFor(a).some((b) => b === builder))
      .map(([name]) => name);
  assert.deepEqual(of(M10S, "towers"), ["DeepAerialTower"]);
  assert.includeMembers(of(M11S, "towers"), ["ExplosionTower", "HeartbreakKickTower"]);
  assert.includeMembers(of(M11S, "spread"), ["CometSpread", "AtomicImpact"]);
  assert.includeMembers(of(M10S, "stack"), ["FreakyPyrotationStack", "Bailout1"]);
});
