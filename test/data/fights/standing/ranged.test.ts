// Every fight, the test fight too: on Watch the Correct Moves as a ranged, two players who both stand
// still never stand on top of each other. The check and why it holds are in test/standing.ts.

import { describe } from "vitest";
import { ENGINE_FIGHTS, eachFight, MANY_FIGHTS_TIMEOUT, engineFightTest as test } from "../../../fights";
import { assertStandApart, rolesOf } from "../../../standing";

describe.each(ENGINE_FIGHTS)("$id: players who stand still never stand on top of each other", (data) => {
  // One test per role, so each has the time of a test that builds many fights.
  test.for(rolesOf("Ranged"))(
    "on Watch the Correct Moves as %s, for every code and pick",
    { timeout: MANY_FIGHTS_TIMEOUT },
    (role, { fights }) => {
      eachFight(fights(data, role), (f) => assertStandApart(f, role));
    },
  );
});
