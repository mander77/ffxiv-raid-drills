// M11S's own parsers for the source import (src/data/fights/m11s/sourceExtras.mjs), on small
// samples. `npm run check:sources` compares what they read with the pinned sources themselves.
import { assert, test } from "vitest";
// @ts-expect-error: a plain Node.js file with no type declarations.
import { EXTRAS, parseLineOfSight, parseSplit, parseWeaponCalls } from "../../../../src/data/fights/m11s/sourceExtras.mjs";

test("a weapon call table: each weapon's delay and duration, in spawn order, without the empty slots", () => {
  const text = [
    "const weaponsMap: (WeaponInfo | undefined)[] = [",
    "  undefined,",
    "  {",
    "    delay: 0,",
    "    duration: 8.7,",
    "  },",
    "  {",
    "    delay: 4.7,",
    "    duration: 5.1,",
    "  },",
    "];",
  ].join("\n");
  assert.deepEqual(parseWeaponCalls(text, "weaponsMap"), [
    { delay: 0, duration: 8.7 },
    { delay: 4.7, duration: 5.1 },
  ]);
  assert.throws(() => parseWeaponCalls(text, "otherMap"), /no otherMap/);
  const odd = text.replace("delay: 4.7,", "delay: (data) => 4.7,");
  assert.throws(() => parseWeaponCalls(odd, "weaponsMap"), /does not read/);
});

test("the line of sight: the radius of each comet, from its class", () => {
  const text =
    "class TripleTyrannhilation(BossModule module) : Components.GenericLineOfSightAOE(module) {\n  const float CometRadius = 2.5f; // guessing\n}";
  assert.deepEqual(parseLineOfSight(text), { cometRadius: 2.5 });
  assert.throws(() => parseLineOfSight("class Other {}"), /no Triple Tyrannhilation/);
});

test("a Flatliner file with no Arena Split stops the import", () => {
  assert.throws(() => parseSplit("class Flatliner {}"), /no Arena Split/);
});

test("each extra reads its file, and names its constant in source.gen.ts with a comment", () => {
  for (const [name, extra] of Object.entries<{ reads: string; parse: unknown; constant: string; doc: string[] }>(EXTRAS)) {
    assert.include(["bossmod", "cactbot"], extra.reads, name);
    assert.isFunction(extra.parse, name);
    assert.match(extra.constant, /^[A-Z_]+$/, name);
    assert.match(extra.doc[0], /^\/\*\* /, name);
    assert.match(extra.doc.at(-1) ?? "", / \*\/$/, name);
  }
});
