import { assert, test } from "vitest";
import { KINDS, kindInfo } from "../../src/lib/kinds";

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

test("a role tower is named after the job type that soaks it; every other kind keeps its name", () => {
  assert.equal(KINDS.tower.name, "Towers");
  assert.equal(kindInfo("roleTower", "Tank").name, "Tank Tower");
  assert.equal(kindInfo("roleTower", "Tank").icon, KINDS.roleTower.icon);
  assert.equal(kindInfo("roleTower").name, "Role Tower");
  // No role tower for the healers yet: it keeps the kind's own name.
  assert.equal(kindInfo("roleTower", "Healer").name, "Role Tower");
  assert.equal(kindInfo("tower", "Tank").name, "Towers");
});
