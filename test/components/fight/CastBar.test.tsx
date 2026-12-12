// CastBar: the boss's cast bar, moving with the fight clock.
import { screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { CastBar } from "../../../src/components/fight/CastBar";
import { CAST_MAX, castOf, newFightState } from "../../../src/lib/fight";
import { TEST_FIGHT } from "../../fixtures/testFight";
import { renderOnClock } from "../../render";

test("before a cast it names the next one; while he casts, its name and the seconds left", () => {
  const frame = renderOnClock(<CastBar />);
  const s = newFightState("watch", TEST_FIGHT.fullFight.build("H1", "K7Q2", {}));
  // A cast that starts more than CAST_MAX seconds after the one before it ends.
  const i = s.lines.findIndex((e, j) => j > 0 && e.time - s.lines[j - 1].time > CAST_MAX + 1);
  const cast = s.lines[i];
  s.time = s.lines[i - 1].time + 1;
  frame(s);
  assert.ok(screen.getByText(`Next: ${cast.name}`));
  s.time = cast.time - 0.5;
  frame(s);
  assert.ok(screen.getByText(cast.name));
  assert.ok(screen.getByText("0.5"));
});

test("after the last cast it says there are no more", () => {
  const frame = renderOnClock(<CastBar />);
  const s = newFightState("watch", TEST_FIGHT.fullFight.build("H1", "K7Q2", {}));
  s.time = s.fight.end + 60;
  frame(s);
  assert.ok(screen.getByText("No more casts"));
});

test("in the run, while a step is asked, it names the hit and counts the time to click", () => {
  const frame = renderOnClock(<CastBar />);
  const s = newFightState("run", TEST_FIGHT.fullFight.build("H1", "K7Q2", {}));
  s.time = s.fight.segs[0].due[0] - 1;
  frame(s);
  assert.ok(screen.getByText(castOf(s).name));
  assert.ok(screen.getByText("1.0 s to click"));
});

test("in the run, before a mechanic, it names the next cast with no seconds", () => {
  const frame = renderOnClock(<CastBar />);
  const s = newFightState("run", TEST_FIGHT.fullFight.build("H1", "K7Q2", {}));
  s.time = s.fight.segs[0].from - 1;
  frame(s);
  assert.ok(screen.getByText(castOf(s).name));
  assert.isNull(screen.queryByText(/\d/), "no number");
});
