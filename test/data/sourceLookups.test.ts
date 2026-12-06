import { describe, expect, test } from "vitest";
import { sourceLookups, tenth } from "../../src/data/sourceLookups";

// A small made-up source, in the shape source.gen.ts writes.
const LINES = [
  { t: 10, name: "Opener" },
  { t: 20.25, name: "Kick" },
  { t: 21, name: "Kick 1" },
  { t: 22, name: "Kick 2" },
  { t: 22.5, name: "Kick Back" },
  { t: 30, name: "Meteor x3", duration: 4.04 },
  { t: 40, name: "Kick" },
  { t: 41, name: "Kick 1" },
] as const;
const ABILITIES = {
  KickCast: { cast: 5.1 },
  Circle: { cast: 3, radius: 6 },
};
const { cactbot, bossmod, castStart, lineEnd, numberedAfter } = sourceLookups(LINES, ABILITIES);

describe("sourceLookups", () => {
  test("tenth rounds a time to one decimal", () => {
    expect(tenth(15.15000001)).toBe(15.2);
    expect(tenth(3)).toBe(3);
  });

  test("cactbot gives the time of the nth line of a name", () => {
    expect(cactbot("Opener")).toBe(10);
    expect(cactbot("Kick", 2)).toBe(40);
  });

  test("cactbot fails on a line that is not there that many times", () => {
    expect(() => cactbot("Kick", 3)).toThrow('cactbot has 2 lines "Kick", not 3');
  });

  test("bossmod gives an ability's cast and shape", () => {
    expect(bossmod("Circle")).toEqual({ cast: 3, radius: 6 });
  });

  test("castStart is the line's time less the cast, to a tenth", () => {
    expect(castStart("KickCast", "Kick")).toBe(15.2);
    expect(castStart("KickCast", "Kick", 2)).toBe(34.9);
  });

  test("lineEnd is the line's time plus its duration, to a tenth", () => {
    expect(lineEnd("Meteor x3")).toBe(34);
  });

  test("lineEnd fails on a line with no duration", () => {
    expect(() => lineEnd("Opener")).toThrow('cactbot gives "Opener" no duration');
  });

  test("numberedAfter gives the numbered lines up to the next line of the name", () => {
    // "Kick Back" is not numbered, and the second "Kick 1" comes after the next "Kick".
    expect(numberedAfter("Kick", 1)).toEqual([
      [21, "Kick 1"],
      [22, "Kick 2"],
    ]);
    // The last line of a name runs to the end.
    expect(numberedAfter("Kick", 2)).toEqual([[41, "Kick 1"]]);
  });
});
