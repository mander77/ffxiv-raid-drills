// The library's drills of the test fight pass the checks every fight's drills must pass: a step
// a builder made needs no test of its own to be safe.
import { assert, describe, test } from "vitest";
import { ROLE_NAMES } from "../../../src/lib/party";
import { buildPattern } from "../../../src/lib/practice";
import { stepZone } from "../../../src/lib/scoring";
import { CODES } from "../../codes";
import { message, problemsIn, shownEarly, spreadProblems } from "../../safety";
import { drawnMatchesRule } from "../../zones";
import { LIBRARY_DRILLS, LIBRARY_FIGHT } from "./library";

const CODE = CODES[0];

describe.each(LIBRARY_DRILLS.map((d) => [d.id, d] as const))("%s", (_id, drill) => {
  test("no correct spot stands in an attack of its step", () => {
    for (const role of ROLE_NAMES) assert.deepEqual(problemsIn(LIBRARY_FIGHT, drill, role, CODE).map(message), []);
  });

  test("nothing a step reveals is on the arena before its click", () => {
    for (const role of ROLE_NAMES) assert.deepEqual(shownEarly(drill, role, CODE), []);
  });

  test("no player stands in another player's spread", () => {
    for (const role of ROLE_NAMES) assert.deepEqual(spreadProblems(LIBRARY_FIGHT, drill, role, CODE), []);
  });

  test("each zone with a rule is drawn where its rule is true", () => {
    for (const role of ROLE_NAMES)
      for (const step of buildPattern(drill, role, CODE).scene.steps) {
        const zone = stepZone(step, []);
        if (zone && "fn" in zone) drawnMatchesRule(zone);
      }
  });
});
