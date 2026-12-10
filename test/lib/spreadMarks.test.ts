import { describe, expect, it } from "vitest";
import { dist } from "../../src/lib/geometry";
import { ROLE_NAMES } from "../../src/lib/party";
import { type MarkSpot, SPREAD_APART, SPREAD_MAX, spreadMarks } from "../../src/lib/spreadMarks";
import type { Point } from "../../src/types";
import { closestApart, HALF_MARK } from "../points";

/** Every role on one point, yours fixed. */
const onePoint = (at: Point, you = "H1"): MarkSpot[] => ROLE_NAMES.map((who) => ({ who, at, fixed: who === you }));

describe("spreadMarks", () => {
  it("spreads the whole party on one point, so every mark shows", () => {
    const drawn = spreadMarks(onePoint([50, 33]));
    expect(closestApart(drawn)).toBeGreaterThan(HALF_MARK);
    for (const p of drawn) expect(dist(p, [50, 33])).toBeLessThanOrEqual(SPREAD_MAX + 1e-9);
  });

  it("keeps your own mark on its spot", () => {
    for (const you of ROLE_NAMES) {
      const drawn = spreadMarks(onePoint([40, 60], you));
      expect(drawn[ROLE_NAMES.indexOf(you)]).toEqual([40, 60]);
    }
  });

  it("spreads a pile without you too", () => {
    const drawn = spreadMarks(ROLE_NAMES.map((who) => ({ who, at: [50, 50] })));
    expect(closestApart(drawn)).toBeGreaterThan(HALF_MARK);
  });

  it("spreads two marks that overlap by more than half", () => {
    const drawn = spreadMarks([
      { who: "H1", at: [50, 72], fixed: true },
      { who: "H2", at: [50, 69.9] },
    ]);
    expect(dist(drawn[0], drawn[1])).toBeCloseTo(SPREAD_APART, 1);
    // Straight away from yours, not across it.
    expect(drawn[1][1]).toBeLessThan(69.9);
  });

  it("leaves marks that stand far enough apart where they are", () => {
    const marks: MarkSpot[] = ROLE_NAMES.map((who, i) => ({ who, at: [10 + i * SPREAD_APART, 50] }));
    expect(spreadMarks(marks)).toEqual(marks.map((m) => m.at));
  });

  it("spreads the same pile the same way every time", () => {
    expect(spreadMarks(onePoint([50, 33]))).toEqual(spreadMarks(onePoint([50, 33])));
  });

  it("moves a mark only a little when it walks a little, so it never jumps", () => {
    // M1 walks through yours, 0.1 units a frame.
    let was: Point | undefined;
    for (let x = 40; x <= 60; x += 0.1) {
      const [, p] = spreadMarks([
        { who: "H1", at: [50, 50], fixed: true },
        { who: "M1", at: [x, 50.5] },
      ]);
      if (was) expect(dist(p, was)).toBeLessThan(1);
      was = p;
    }
  });
});
