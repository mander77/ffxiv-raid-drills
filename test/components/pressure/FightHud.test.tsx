// FightHud: the run's cast bar over its prompt.
import { screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { FightHud } from "../../../src/components/pressure/FightHud";
import { castOf, newFightState, promptOf } from "../../../src/lib/fight";
import { TEST_FIGHT } from "../../fixtures/testFight";
import { renderOnClock } from "../../render";

test("it shows the cast bar and the prompt of the same moment", () => {
  const frame = renderOnClock(<FightHud />);
  const s = newFightState("run", TEST_FIGHT.fullFight.build("H1", "K7Q2", {}));
  s.t = s.fight.segs[0].due[0] - 1;
  frame(s);
  assert.ok(screen.getByText(castOf(s).name));
  assert.ok(screen.getByText(promptOf(s).text));
});
