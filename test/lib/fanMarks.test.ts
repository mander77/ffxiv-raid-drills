import { describe, expect, it } from "vitest";
import { FAN_APART, FAN_MAX, fanMarks, type MarkSpot } from "../../src/lib/fanMarks";
import { dist } from "../../src/lib/geometry";
import { ROLE_NAMES } from "../../src/lib/party";
import type { Point } from "../../src/types";
import { closestApart, HALF_MARK } from "../points";

/** Every role on one point, yours fixed. */
const onePoint = (at: Point, you = "H1"): MarkSpot[] => ROLE_NAMES.map((who) => ({ who, at, fixed: who === you }));

describe("fanMarks", () => {
  it("fans out the whole party on one point, so every mark shows", () => {
    const drawn = fanMarks(onePoint([50, 33]));
    expect(closestApart(drawn)).toBeGreaterThan(HALF_MARK);
    for (const p of drawn) expect(dist(p, [50, 33])).toBeLessThanOrEqual(FAN_MAX + 1e-9);
  });

  it("keeps your own mark on its spot", () => {
    for (const you of ROLE_NAMES) {
      const drawn = fanMarks(onePoint([40, 60], you));
      expect(drawn[ROLE_NAMES.indexOf(you)]).toEqual([40, 60]);
    }
  });

  it("fans out a pile without you too", () => {
    const drawn = fanMarks(ROLE_NAMES.map((who) => ({ who, at: [50, 50] })));
    expect(closestApart(drawn)).toBeGreaterThan(HALF_MARK);
  });

  it("fans out two marks that overlap by more than half", () => {
    const drawn = fanMarks([
      { who: "H1", at: [50, 72], fixed: true },
      { who: "H2", at: [50, 69.9] },
    ]);
    expect(dist(drawn[0], drawn[1])).toBeCloseTo(FAN_APART, 1);
    // Straight away from yours, not across it.
    expect(drawn[1][1]).toBeLessThan(69.9);
  });

  it("leaves marks that stand far enough apart where they are", () => {
    const marks: MarkSpot[] = ROLE_NAMES.map((who, i) => ({ who, at: [10 + i * FAN_APART, 50] }));
    expect(fanMarks(marks)).toEqual(marks.map((m) => m.at));
  });

  it("fans out the same pile the same way every time", () => {
    expect(fanMarks(onePoint([50, 33]))).toEqual(fanMarks(onePoint([50, 33])));
  });

  it("moves a mark only a little when it walks a little, so it never jumps", () => {
    // M1 walks through yours, 0.1 units a frame.
    let was: Point | undefined;
    for (let x = 40; x <= 60; x += 0.1) {
      const [, p] = fanMarks([
        { who: "H1", at: [50, 50], fixed: true },
        { who: "M1", at: [x, 50.5] },
      ]);
      if (was) expect(dist(p, was)).toBeLessThan(1);
      was = p;
    }
  });
});
