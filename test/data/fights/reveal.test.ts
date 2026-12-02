// What a step reveals happens once you click: it must never be on the arena before that click, or
// it gives the answer away. This checks, for every drill of every fight, each variant, every slot
// that plays it and the fight's pattern codes, that none of it is on the arena while the step is
// asked (shownEarly in test/safety.ts), and that no other player stands in their own first answer
// before you click (othersOnAnswer).

import { describe, expect, test } from "vitest";
import { FIGHTS } from "../../../src/data/fights";
import { codesOf } from "../../codes";
import { othersOnAnswer, shownEarly } from "../../safety";
import { slotsOf } from "../../slots";

describe.each(FIGHTS)("$id", (fight) => {
  const codes = codesOf(fight);

  describe("nothing a step reveals is on the arena before you click", () => {
    test.each(fight.drills.map((d) => [d.id, d] as const))("%s", (_id, drill) => {
      expect([...new Set(slotsOf(fight, drill.id).flatMap((s) => codes.flatMap((c) => shownEarly(drill, s, c))))]).toEqual([]);
    });
  });

  describe("no other player stands in their first answer before you click", () => {
    test.each(fight.drills.map((d) => [d.id, d] as const))("%s", (_id, drill) => {
      expect([...new Set(slotsOf(fight, drill.id).flatMap((s) => codes.flatMap((c) => othersOnAnswer(fight, drill, s, c))))]).toEqual([]);
    });
  });
});
