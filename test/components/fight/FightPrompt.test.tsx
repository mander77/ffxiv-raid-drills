// FightPrompt: the run's prompt, moving with the fight clock.
import { screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { FightPrompt } from "../../../src/components/fight/FightPrompt";
import { newFightState, promptOf } from "../../../src/lib/fight";
import { TEST_FIGHT } from "../../fixtures/testFight";
import { renderOnClock } from "../../render";

test("it shows the question of the step asked, with the seconds left to click, and says so", () => {
  const frame = renderOnClock(<FightPrompt />);
  const s = newFightState("run", TEST_FIGHT.fullFight.build("H1", "K7Q2", {}));
  s.t = s.fight.segs[0].due[0] - 1;
  frame(s);
  const p = promptOf(s);
  assert.ok(screen.getByText(p.text));
  assert.ok(screen.getByText("1.0 s"));
  assert.ok(screen.getByText("to click"));
});

test("paused, the badge says which step it is, not a time to click", () => {
  const frame = renderOnClock(<FightPrompt />);
  const s = newFightState("run", TEST_FIGHT.fullFight.build("H1", "K7Q2", {}), { paused: true });
  s.t = s.fight.segs[0].due[0] - 1;
  frame(s);
  assert.ok(screen.getByText(`1/${s.fight.segs[0].due.length}`));
  assert.isNull(screen.queryByText("to click"));
});
