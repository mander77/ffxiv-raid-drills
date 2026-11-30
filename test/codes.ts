// Pattern codes for the tests: one fixed list, and random codes that name themselves when a test fails.
import type { Drill } from "../src/types";
import { newCode, random, withSeed } from "../src/util";

/** The fixed pattern codes the safety tests build: they reach every variant (test/codes.test.ts
    checks it) and many weapon spots and orders. */
export const CODES: readonly string[] =
  "2222 2345 3K7Q 4ZZ9 5MPA 6BXR 7HJW 8C3T 9DLE AF4N BG5U CQ6V DR7X ES8Y FT9Z GU2B HV3C JW4D KX5F LY6G MZ7H NA8J PB9K QC2L RD3M SE4N TF5P UG6Q VH7R WJ8S".split(
    " ",
  );

/** The variant a code picks for a drill with variants, as buildPattern picks it. */
export const variantOf = (drill: Drill, code: string): string | null =>
  drill.variants ? withSeed(code, () => drill.variants?.[Math.floor(random() * drill.variants.length)] ?? null) : null;

/** Runs check n times (i counts them from 0), each with a new pattern code and inside
    withSeed(code), so a pattern built inside it comes from that code. A failure names the code:
    withSeed(code, ...) or buildFight(slot, code) builds the same pattern again. The codes are the
    same each run (test/setup/random.ts). */
export function eachCode(n: number, check: (code: string, i: number) => void): void {
  for (let i = 0; i < n; i++) {
    const code = newCode();
    try {
      withSeed(code, () => check(code, i));
    } catch (e) {
      if (e instanceof Error) e.message = `code ${code}: ${e.message}`;
      throw e;
    }
  }
}
