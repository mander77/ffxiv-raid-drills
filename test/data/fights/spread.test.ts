// Every spread of every fight: for each drill, each variant, every role that plays it and the
// fight's pattern codes, the test answers each step with its correct spot and checks that when a
// spread step (Step.spread) hits, no player stands in another player's circle (spreadProblems in
// test/safety.ts).

import { describe, expect, test } from "vitest";
import { codesOf } from "../../codes";
import { FIGHT_DATA } from "../../fights";
import { rolesOf } from "../../roles";
import { spreadProblems } from "../../safety";

describe.each(FIGHT_DATA)("$id: no player stands in another player's spread", (fight) => {
  const codes = codesOf(fight);
  test.each(fight.drills.map((d) => [d.id, d] as const))("%s", (_id, drill) => {
    expect(rolesOf(fight, drill.id).flatMap((role) => codes.flatMap((c) => spreadProblems(fight, drill, role, c)))).toEqual([]);
  });
});
