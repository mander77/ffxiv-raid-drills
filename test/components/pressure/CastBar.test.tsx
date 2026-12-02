// CastBar: the boss's cast bar, moving with the fight clock.
import { screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { CastBar } from "../../../src/components/pressure/CastBar";
import { newFightState } from "../../../src/lib/fight";
import { buildFight } from "../../m11s";
import { renderOnClock } from "../../render";

test("before a cast it names the next one; while he casts, its name and the seconds left", () => {
  const frame = renderOnClock(<CastBar />);
  const s = newFightState("watch", buildFight("H1", "K7Q2"));
  const first = s.lines[0];
  s.t = 0;
  frame(s);
  assert.ok(screen.getByText(`Next: ${first.name}`));
  s.t = first.t - 0.5;
  frame(s);
  assert.ok(screen.getByText(first.name));
  assert.ok(screen.getByText("0.5"));
});

test("after the last cast it says there are no more", () => {
  const frame = renderOnClock(<CastBar />);
  const s = newFightState("watch", buildFight("H1", "K7Q2"));
  s.t = s.fight.end + 60;
  frame(s);
  assert.ok(screen.getByText("No more casts"));
});
