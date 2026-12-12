// The run's progress, in mechanics.
import { screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { RunProgress } from "../../../src/components/fight/RunProgress";
import { newFightState } from "../../../src/lib/fight";
import { TEST_FIGHT } from "../../fixtures/testFight";
import { renderOnClock } from "../../render";

test("the run's progress counts mechanics", () => {
  const frame = renderOnClock(<RunProgress />);
  const s = newFightState("run", TEST_FIGHT.fullFight.build("H1", "K7Q2", {}));
  const n = s.fight.segs.length;
  frame(s);
  assert.ok(screen.getByText(`Mechanic 1 of ${n}`));
  s.time = s.fight.segs[1].from;
  frame(s);
  assert.ok(screen.getByText(`Mechanic 2 of ${n}`));
  s.time = s.fight.end;
  frame(s);
  assert.ok(screen.getByText(`Mechanic ${n} of ${n}`));
});
