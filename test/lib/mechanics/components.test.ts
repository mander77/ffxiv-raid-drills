import { assert, test } from "vitest";
import { BUILDERS, buildersOf } from "../../../src/lib/mechanics/components";

test("a BossMod component gives its builders; one the library does not build yet gives none", () => {
  assert.deepEqual(buildersOf("CastTowers"), ["towers"]);
  assert.deepEqual(buildersOf("GenericStackSpread"), ["stack", "spread"]);
  assert.deepEqual(buildersOf("BossComponent"), [], "a module's own code");
  assert.deepEqual(buildersOf("toString"), [], "not a name every object has");
});

test("each AOE component has the builder of its own name", () => {
  for (const name of ["GenericAOEs", "StandardAOEs", "GroupedAOEs"] as const)
    assert.deepEqual<readonly string[]>(BUILDERS[name], [`${name[0].toLowerCase()}${name.slice(1)}`]);
});
