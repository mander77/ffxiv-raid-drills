// Every test file starts here (vite.config.ts, setupFiles). It makes the tests give the same
// result on every run: Math.random becomes a seeded generator that starts again before each test.
// So the random pattern codes (newCode) and the patterns built outside a code are the same each
// run, and a failure comes back when you run the test again.
//
// It must run before the app's code loads: src/lib/random.ts keeps the Math.random it finds then.
// So this file imports nothing from src/.
import { beforeEach } from "vitest";

/** The seed every test starts from. Any fixed number does; this one is the app's choice. */
const SEED = 2026;

/** A small seeded generator (mulberry32, as in src/lib/random.ts). Each call returns a number from 0 up to 1. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let next = seeded(SEED);
// One function for the whole file, so code that kept a reference to Math.random gets the reset too.
Math.random = () => next();
beforeEach(() => {
  next = seeded(SEED);
});
