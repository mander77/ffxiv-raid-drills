// Every fight's pattern codes: the list the safety tests build (codesOf) reaches each variant of
// its drills, and a code always builds the same full fight.
import { assert, describe, expect, test } from "vitest";
import { FIGHTS } from "../../../src/data/fights";
import { isCode } from "../../../src/lib/random";
import { codesOf, eachCode, variantOf } from "../../codes";

describe.each(FIGHTS)("$id", (fight) => {
  test("the fixed codes are codes the app accepts, and reach every variant", () => {
    const codes = codesOf(fight);
    for (const c of codes) assert.ok(isCode(c), c);
    for (const drill of fight.drills.filter((d) => d.variants)) {
      expect(new Set(codes.map((c) => variantOf(drill, c))), drill.id).toEqual(new Set(drill.variants));
    }
  });

  test("a fight code always rebuilds the same fight", () => {
    const { build, random } = fight.fullFight;
    eachCode(10, (c) => {
      const once = build("H2", c, random);
      assert.equal(once.code, c);
      assert.equal(JSON.stringify(build("H2", c, random)), JSON.stringify(once));
    });
  });
});
