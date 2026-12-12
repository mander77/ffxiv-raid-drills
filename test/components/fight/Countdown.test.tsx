// The run's 3-2-1 before each mechanic.
import { screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { Countdown } from "../../../src/components/fight/Countdown";
import { LEAD, newFightState } from "../../../src/lib/fight";
import { TEST_FIGHT } from "../../fixtures/testFight";
import { renderOnClock } from "../../render";

test("the countdown shows 3-2-1 and the next mechanic before it, then goes", () => {
  const frame = renderOnClock(<Countdown />);
  const s = newFightState("run", TEST_FIGHT.fullFight.build("H1", "K7Q2", {}));
  const first = s.fight.segs[0];
  frame(s);
  assert.ok(screen.getByText("3"));
  assert.ok(screen.getByText(first.title));
  s.time = first.from - 0.5;
  frame(s);
  assert.ok(screen.getByText("1"));
  s.time = first.from;
  frame(s);
  assert.equal(screen.queryByText(first.title), null);
});

test("the countdown stays away on the player", () => {
  const frame = renderOnClock(<Countdown />);
  const s = newFightState("watch", TEST_FIGHT.fullFight.build("H1", "K7Q2", {}));
  s.time = s.fight.segs[0].from - LEAD;
  frame(s);
  assert.equal(screen.queryByText(s.fight.segs[0].title), null);
});
