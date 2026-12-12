// Seeded random and pattern codes.
import { assert, test } from "vitest";
import { isCode, newCode, pickOne, random, withSeed } from "../../src/lib/random";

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

test("pickOne takes one item with exactly one random() call, as list[floor(random() * length)] did", () => {
  const list = ["a", "b", "c", "d", "e"] as const;
  for (const code of ["AAAA", "K7P2", "ZZZZ"]) {
    const [picked, next] = withSeed(code, () => [pickOne(list), random()]);
    const [byHand, nextByHand] = withSeed(code, () => [list[Math.floor(random() * list.length)], random()]);
    assert.equal(picked, byHand, code);
    assert.equal(next, nextByHand, `${code}: the next random() call is the same`);
  }
});
