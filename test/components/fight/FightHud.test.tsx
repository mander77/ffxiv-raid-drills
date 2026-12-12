// FightHud: the run's cast bar over its prompt.
import { screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { FightHud } from "../../../src/components/fight/FightHud";
import { castOf, newFightState, promptOf } from "../../../src/lib/fight";
import { TEST_FIGHT } from "../../fixtures/testFight";
import { renderOnClock } from "../../render";

test("it shows the cast bar and the prompt of the same moment", () => {
  const frame = renderOnClock(<FightHud />);
  const s = newFightState("run", TEST_FIGHT.fullFight.build("H1", "K7Q2", {}));
  s.time = s.fight.segs[0].due[0] - 1;
  frame(s);
  assert.ok(screen.getByText(castOf(s).name));
  assert.ok(screen.getByText(promptOf(s).text));
});

test("while a step is asked, it shows one number, the time to click in the cast bar, and says what it is", () => {
  const frame = renderOnClock(<FightHud />);
  const s = newFightState("run", TEST_FIGHT.fullFight.build("H1", "K7Q2", {}));
  s.time = s.fight.segs[0].due[0] - 1;
  frame(s);
  const numbers = (document.body.textContent ?? "").match(/\d+(\.\d+)?/g) ?? [];
  assert.deepEqual(numbers, ["1.0"]);
  assert.ok(screen.getByText("1.0 s to click"));
});

test("between mechanics, it names the next cast and the next mechanic apart, with no seconds", () => {
  const frame = renderOnClock(<FightHud />);
  const s = newFightState("run", TEST_FIGHT.fullFight.build("H1", "K7Q2", {}));
  const seg = s.fight.segs[0];
  s.time = seg.from - 1;
  frame(s);
  assert.ok(screen.getByText(`Next mechanic: ${seg.title}`));
  // The cast bar names a cast, never the mechanic ("Next cast: ..." before it starts), and
  // neither line counts the seconds: the 3-2-1 over the arena does.
  assert.ok(screen.getByText(castOf(s).name));
  assert.notMatch(document.body.textContent ?? "", /\d/);
});
