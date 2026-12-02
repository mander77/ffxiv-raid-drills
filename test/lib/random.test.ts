// Seeded random and pattern codes.
import { assert, test } from "vitest";
import { isCode, newCode } from "../../src/lib/random";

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
