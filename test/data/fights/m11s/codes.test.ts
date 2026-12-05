import { assert, describe, expect, test } from "vitest";
import { M11S } from "../../../../src/data/fights/m11s";
import { DRILLS } from "../../../../src/data/fights/m11s/drills";
import { READY_SLOTS } from "../../../../src/lib/party";
import { changes } from "../../../../src/lib/practice";
import { isCode, random, withSeed } from "../../../../src/lib/random";
import type { SlotName } from "../../../../src/types";
import { CODES, CODES_TRIED, codesOf, eachOf, everyPattern, patternsIn } from "../../../codes";
import {
  ASSAULT_CODES,
  ASSAULT_PATTERNS,
  assaultPattern,
  ORBITAL_CODES,
  ORBITAL_PATTERNS,
  orbitalPattern,
  ULTIMATE_CODES,
  ULTIMATE_PATTERNS,
  ultimatePattern,
  VOID_CODES,
  VOID_PATTERNS,
  voidPattern,
} from "../../../m11sCodes";

test("M11S's codes are the fixed codes alone: they reach every variant with no code added", () => {
  // test/data/fights/codes.test.ts checks that a fight's codes reach every variant.
  expect(codesOf(M11S)).toEqual(CODES);
});

test("a pattern code always rebuilds the same drill pattern", () => {
  eachOf(CODES, (c) => {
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
  eachOf(CODES, (c) => {
    patterns.add(JSON.stringify(withSeed(c, () => assault.build("H1", null))));
  });
  assert.isAbove(patterns.size, 5, `${CODES.length} codes, only ${patterns.size} patterns`);
});

// Each list of M11S codes, with the patterns it must reach and how a pattern is built.
const PATTERN_LISTS: Array<[string, readonly string[], number, (s: SlotName) => unknown]> = [
  ["Assault Evolved", ASSAULT_CODES, ASSAULT_PATTERNS, assaultPattern],
  ["Ultimate Trophy Weapons", ULTIMATE_CODES, ULTIMATE_PATTERNS, ultimatePattern],
  ["Orbital Omen", ORBITAL_CODES, ORBITAL_PATTERNS, orbitalPattern],
  ["Void Stardust into the Second Weapons", VOID_CODES, VOID_PATTERNS, voidPattern],
];

describe.each(PATTERN_LISTS)("the %s codes", (_name, codes, count, pattern) => {
  test("are codes the app accepts, and reach every pattern for every slot", () => {
    for (const c of codes) assert.ok(isCode(c), c);
    for (const s of READY_SLOTS) expect(new Set(codes.map((c) => JSON.stringify(withSeed(c, () => pattern(s))))).size, s).toBe(count);
  });

  test("leave no pattern out: many more codes find no other", () => {
    expect(patternsIn(CODES_TRIED, () => pattern("H1"))).toBe(count);
  });
});

test("everyPattern fails when there are fewer patterns than it asks for", () => {
  expect(() => everyPattern(3, () => random() < 0.5)).toThrow("only 2 of 3 patterns");
});
