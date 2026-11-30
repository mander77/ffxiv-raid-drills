import { assert, expect, test } from "vitest";
import { DRILLS } from "../src/data/fights/m11s/drills";
import { buildFight } from "../src/data/fights/m11s/fight";
import { changes } from "../src/lib/practice";
import { isCode, newCode, withSeed } from "../src/util";
import { CODES, eachCode, variantOf } from "./codes";

test("new codes are 4 easy-to-read characters", () => {
  for (let i = 0; i < 30; i++) {
    const c = newCode();
    assert.ok(isCode(c), c);
    assert.notMatch(c, /[01OI]/, c);
  }
  assert.ok(isCode("a7k2"), "lower case is fine");
  assert.notOk(isCode("A0K2"), "no zero");
  assert.notOk(isCode("A7K"), "4 characters");
});

test("the fixed codes are codes the app accepts, and reach every variant", () => {
  for (const c of CODES) assert.ok(isCode(c), c);
  for (const drill of DRILLS.filter((d) => d.variants)) {
    expect(new Set(CODES.map((c) => variantOf(drill, c))), drill.id).toEqual(new Set(drill.variants));
  }
});

test("a pattern code always rebuilds the same drill pattern", () => {
  eachCode(10, (c) => {
    for (const m of DRILLS.filter(changes)) {
      const once = JSON.stringify(withSeed(c, () => m.build("H1", null)));
      assert.equal(JSON.stringify(withSeed(c, () => m.build("H1", null))), once, m.id);
    }
  });
});

test("different codes give different patterns", () => {
  const assault = DRILLS.find((m) => m.id === "m-assault");
  if (!assault) throw new Error("missing drill m-assault");
  const patterns = new Set<string>();
  eachCode(30, (c) => {
    patterns.add(JSON.stringify(withSeed(c, () => assault.build("H1", null))));
  });
  assert.isAbove(patterns.size, 5, `30 codes, only ${patterns.size} patterns`);
});

test("a fight code always rebuilds the same fight", () => {
  eachCode(10, (c) => {
    const once = buildFight("H2", c);
    assert.equal(once.code, c);
    assert.equal(JSON.stringify(buildFight("H2", c)), JSON.stringify(once));
  });
});
