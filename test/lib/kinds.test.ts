import { assert, test } from "vitest";
import { KINDS } from "../../src/lib/kinds";

test("every kind has a name, a meaning and an icon, and no two share a name", () => {
  const kinds = Object.values(KINDS);
  for (const k of kinds) {
    assert.isNotEmpty(k.name);
    assert.isNotEmpty(k.meaning);
    assert.ok(k.icon);
  }
  assert.equal(new Set(kinds.map((k) => k.name)).size, kinds.length);
});

test("a tower takes its number from its mechanic; a stack has its own", () => {
  for (const k of Object.values(KINDS)) assert.isFalse(k.soaked === true && k.count !== undefined, k.name);
  assert.isTrue(KINDS.tower.soaked);
  assert.equal(KINDS.pairStack.count, "2");
  assert.isUndefined(KINDS.stack.count);
});
