// FightPanel: the mechanic on the arena in the player, or what comes next between mechanics.
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { assert, test, vi } from "vitest";
import { FightPanel } from "../../../src/components/pressure/FightPanel";
import { newFightState, viewOf } from "../../../src/lib/fight";
import { TEST_FIGHT } from "../../fixtures/testFight";
import { renderOnClock } from "../../render";

const FIGHT = TEST_FIGHT.fullFight.build("H1", "K7Q2", {});

/** The panel at fight time t, after one frame of the fight clock. */
function panelAt(t: number) {
  const s = newFightState("watch", FIGHT, { paused: true });
  s.t = t;
  const onGoTo = vi.fn();
  const frame = renderOnClock(<FightPanel view={viewOf(s)} fight={FIGHT} onGoTo={onGoTo} onGoToStep={() => {}} onSpawns={() => {}} />);
  frame(s);
  return onGoTo;
}

test("during a mechanic it names the mechanic", () => {
  const seg = FIGHT.segs[0];
  panelAt(seg.from + 0.1);
  assert.ok(screen.getByRole("heading", { name: seg.title }));
});

test("between mechanics it names the next one, and its button goes there", async () => {
  const onGoTo = panelAt(0);
  assert.ok(screen.getByRole("heading", { name: "Between mechanics" }));
  const next = FIGHT.segs[0];
  assert.ok(screen.getByText(new RegExp(`^Next mechanic: ${next.title} at`)));
  await userEvent.setup().click(screen.getByRole("button", { name: "Jump to Next Mechanic" }));
  assert.deepEqual(onGoTo.mock.calls, [[next]]);
});
