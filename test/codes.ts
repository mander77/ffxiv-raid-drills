// Pattern codes for the tests: fixed lists, and random codes that name themselves when a test fails.

import type { FightData } from "../src/data/fights/types";
import { newCode, random, withSeed } from "../src/lib/random";
import type { Drill } from "../src/types";

/** The fixed pattern codes the safety tests build, for every fight (codesOf). For M11S they reach
    every variant (test/data/fights/m11s/codes.test.ts checks it) and many weapon spots and orders. */
export const CODES: readonly string[] =
  "2222 2345 3K7Q 4ZZ9 5MPA 6BXR 7HJW 8C3T 9DLE AF4N BG5U CQ6V DR7X ES8Y FT9Z GU2B HV3C JW4D KX5F LY6G MZ7H NA8J PB9K QC2L RD3M SE4N TF5P UG6Q VH7R WJ8S".split(
    " ",
  );

/** The variant a code picks for a drill with variants, as buildPattern picks it. */
export const variantOf = (drill: Drill, code: string): string | null =>
  drill.variants ? withSeed(code, () => drill.variants?.[Math.floor(random() * drill.variants.length)] ?? null) : null;

/** Each fight's codes, built once. */
const codesByFight = new Map<string, readonly string[]>();

/** A fight's fixed pattern codes for the safety tests: CODES, then, in a fixed order, one more
    code for each drill variant that CODES leave out. So every fight's list reaches each variant
    of its drills, with no list to write by hand (test/data/fights/codes.test.ts checks it).
    M11S's list is CODES alone. */
export function codesOf(fight: FightData): readonly string[] {
  const known = codesByFight.get(fight.id);
  if (known) return known;
  const codes = [...CODES];
  for (const drill of fight.drills) {
    const missing = new Set(drill.variants ?? []);
    for (const c of codes) missing.delete(variantOf(drill, c) ?? "");
    for (let i = 0; missing.size > 0 && i < CODES_TRIED; i++) {
      const v = variantOf(drill, codeAt(i)) ?? "";
      if (!missing.delete(v)) continue;
      codes.push(codeAt(i));
    }
  }
  codesByFight.set(fight.id, codes);
  return codes;
}

/** The characters of a pattern code, in the order everyPattern tries them. */
const CODE_CHARS = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
/** How many codes everyPattern tries before it gives up. Every list in the tests is complete well
    before this; the limit only stops a test that asks for more patterns than there are. */
export const CODES_TRIED = 5000;

/** The code number i, in a fixed order: "2222", "2223" ... "222Z", "2232" ... */
const codeAt = (i: number): string =>
  [3, 2, 1, 0].map((k) => CODE_CHARS[Math.floor(i / CODE_CHARS.length ** k) % CODE_CHARS.length]).join("");

/** n fixed codes: CODES first, then the codes in a fixed order. */
export const fixedCodes = (n: number): string[] => {
  const codes = CODES.slice(0, n);
  for (let i = 0; codes.length < n; i++) if (!codes.includes(codeAt(i))) codes.push(codeAt(i));
  return codes;
};

/** One code for each pattern that build can make, inside withSeed(code): the first code, in a
    fixed order, that builds it. Two patterns are the same when their JSON is the same. It fails
    unless it finds all `count` patterns, so a list that once reached every pattern cannot quietly
    lose one; test/data/fights/m11s/codes.test.ts checks that there are no more than `count`. */
export function everyPattern(count: number, build: () => unknown): string[] {
  const seen = new Set<string>(),
    codes: string[] = [];
  for (let i = 0; i < CODES_TRIED && codes.length < count; i++) {
    const code = codeAt(i),
      key = JSON.stringify(withSeed(code, build));
    if (seen.has(key)) continue;
    seen.add(key);
    codes.push(code);
  }
  if (codes.length < count) throw new Error(`only ${codes.length} of ${count} patterns in the first ${CODES_TRIED} codes`);
  return codes;
}

/** How many different patterns build makes over the first `tried` codes (see everyPattern). */
export const patternsIn = (tried: number, build: () => unknown): number =>
  new Set(Array.from({ length: tried }, (_, i) => JSON.stringify(withSeed(codeAt(i), build)))).size;

/** Runs check once for each code, inside withSeed(code), so a pattern built inside it comes from
    that code. A failure names the code: withSeed(code, ...) or buildFight(slot, code) builds the
    same pattern again. */
export function eachOf(codes: readonly string[], check: (code: string, i: number) => void): void {
  codes.forEach((code, i) => {
    try {
      withSeed(code, () => check(code, i));
    } catch (e) {
      if (e instanceof Error) e.message = `code ${code}: ${e.message}`;
      throw e;
    }
  });
}

/** Runs check n times (i counts them from 0), as eachOf does, each with a new pattern code. The
    codes are the same each run (test/setup/random.ts). */
export const eachCode = (n: number, check: (code: string, i: number) => void): void =>
  eachOf(
    Array.from({ length: n }, () => newCode()),
    check,
  );
