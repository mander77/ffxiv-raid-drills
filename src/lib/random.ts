// Random numbers for patterns, and the pattern codes they are seeded from.

/* Random numbers for patterns. They come from Math.random, except inside withSeed(), which
   uses a seeded generator: the same seed always gives the same numbers, so a pattern code
   always rebuilds the same pattern. */
let rng: () => number = Math.random;
export const random = (): number => rng();

/** A small seeded generator (mulberry32). Each call returns a number from 0 up to 1. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Run fn with random() seeded from a pattern code, and return what fn returns. */
// TS note: <T> lets withSeed return whatever fn returns, a Scene or a Fight, with its own type.
// try/finally works as in C#: the old generator comes back even if fn throws.
export function withSeed<T>(code: string, fn: () => T): T {
  return seededBy(codeSeed(code), fn);
}

/** Run fn with random() seeded from a pattern code and the name of one part of a fight, such as
    "dodge". Each part gets its own stream of numbers: a part can change, or a new part can come
    in, and every other part keeps its pattern. A new fight builds each random part of its full
    fight this way. M11S does not: it rolls every part from one withSeed stream, in a fixed
    order, so its codes keep their patterns. */
export function withPartSeed<T>(code: string, part: string, fn: () => T): T {
  return seededBy(codeSeed(code) ^ textHash(part), fn);
}

/** Run fn with random() from a generator seeded with seed, then put the old one back. */
function seededBy<T>(seed: number, fn: () => T): T {
  const before = rng;
  rng = seeded(seed);
  try {
    return fn();
  } finally {
    rng = before;
  }
}

/** A 32-bit hash of a text (FNV-1a), so each part's name gives its own seed. */
function textHash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

/* Pattern codes: 4 characters, without 0, O, 1 and I, which are easy to mix up. */
const CODE_CHARS = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
export const newCode = (): string => Array.from({ length: 4 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join("");
export const isCode = (s: string): boolean => /^[2-9A-HJ-NP-Z]{4}$/.test(s.toUpperCase());
function codeSeed(code: string): number {
  let n = 0;
  for (const ch of code.toUpperCase()) n = n * CODE_CHARS.length + Math.max(0, CODE_CHARS.indexOf(ch));
  return n * 2654435761; // spread nearby codes far apart
}

/** One item of a list, picked with exactly one random() call, so a pattern code keeps its pattern. */
// TS note: `readonly T[]` takes any array, a read-only one too (`as const`), like IReadOnlyList<T> in C#.
export const pickOne = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)];

export function shuffle<T>(a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
