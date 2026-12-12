// Seeded random and pattern codes.
import { assert, test } from "vitest";
import { isCode, newCode, pickOne, random, withPartSeed, withSeed } from "../../src/lib/random";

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

test("withSeed gives a code the same numbers as before: every pattern code keeps its pattern", () => {
  // The first numbers of two codes, as withSeed gave them before withPartSeed came in.
  assert.deepEqual(
    withSeed("K7Q2", () => [random(), random(), random()]),
    [0.8123712590895593, 0.4436693782918155, 0.6008539125323296],
  );
  assert.deepEqual(
    withSeed("ZZZZ", () => [random(), random(), random()]),
    [0.6528966869227588, 0.41639103228226304, 0.3764623408205807],
  );
  assert.deepEqual(
    withSeed("k7q2", () => random()),
    withSeed("K7Q2", () => random()),
    "lower case is the same code",
  );
});

test("withPartSeed gives each part its own numbers, the same for the same code and part", () => {
  for (const code of ["AAAA", "K7P2", "ZZZZ"]) {
    const a = withPartSeed(code, "first", () => [random(), random()]);
    assert.deepEqual(
      withPartSeed(code, "first", () => [random(), random()]),
      a,
      `${code}: the same again`,
    );
    assert.notDeepEqual(
      withPartSeed(code, "second", () => [random(), random()]),
      a,
      `${code}: another part`,
    );
    assert.notDeepEqual(
      withSeed(code, () => [random(), random()]),
      a,
      `${code}: not the code's own stream`,
    );
  }
  assert.notDeepEqual(
    withPartSeed("AAAA", "first", () => random()),
    withPartSeed("AAAB", "first", () => random()),
    "another code",
  );
});

test("with a seed for each part, a new part changes no other part's pattern", () => {
  /** A fight of two parts, and with `extra` a third between them that rolls three times. */
  const build = (code: string, extra: boolean): number[] => {
    const first = withPartSeed(code, "first", () => random());
    if (extra) withPartSeed(code, "new", () => [random(), random(), random()]);
    const second = withPartSeed(code, "second", () => random());
    return [first, second];
  };
  for (const code of ["AAAA", "K7P2", "ZZZZ"]) assert.deepEqual(build(code, true), build(code, false), code);
  // One stream for the whole fight, as M11S has: the new part moves the second part's numbers.
  const oneStream = (code: string, extra: boolean): number[] =>
    withSeed(code, () => {
      const first = random();
      if (extra) [random(), random(), random()];
      return [first, random()];
    });
  assert.notDeepEqual(oneStream("K7P2", true), oneStream("K7P2", false));
});

test("the seed goes back once a part is built, even when it throws", () => {
  const outside = withSeed("K7P2", () => {
    const before = random();
    assert.throws(() =>
      withPartSeed("K7P2", "broken", () => {
        throw new Error("broken");
      }),
    );
    return [before, random()];
  });
  assert.deepEqual(
    outside,
    withSeed("K7P2", () => [random(), random()]),
  );
});
