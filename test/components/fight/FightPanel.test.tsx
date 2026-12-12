// FightPanel: the mechanic on the arena in the player, or what comes next between mechanics.
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { assert, test, vi } from "vitest";
import { FightPanel } from "../../../src/components/fight/FightPanel";
import { newFightState, viewOf } from "../../../src/lib/fight";
import { TEST_FIGHT } from "../../fixtures/testFight";
import { renderOnClock } from "../../render";

const FIGHT = TEST_FIGHT.fullFight.build("H1", "K7Q2", {});

/** The panel at fight time t, after one frame of the fight clock. */
function panelAt(t: number) {
  const s = newFightState("watch", FIGHT, { paused: true });
  s.time = t;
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

test("during a crowd mechanic you do not play, it names it, says you do nothing, and asks no step", async () => {
  const buster = FIGHT.crowd?.[0];
  if (!buster) throw new Error("The test fight has no crowd mechanic for H1");
  panelAt(buster.from + 1);
  assert.ok(screen.getByRole("heading", { name: buster.title }));
  assert.ok(screen.getByText("You do not resolve this mechanic."));
  assert.notOk(screen.queryByText(/^Step \d/));
  assert.notOk(screen.queryByText("Correct move:"));
});

test("at the end of the mechanic before a crowd mechanic, Next goes to the crowd mechanic", async () => {
  const buster = FIGHT.crowd?.[0];
  const last = FIGHT.segs[FIGHT.segs.length - 1];
  const s = newFightState("watch", FIGHT, { paused: true });
  s.time = last.due[last.due.length - 1] + 1;
  s.results[FIGHT.segs.length - 1] = last.due.map(() => ({ spot: [0, 0], correct: true, zone: { c: [0, 0], r: 1 }, drop: null }));
  const onGoTo = vi.fn();
  const frame = renderOnClock(<FightPanel view={viewOf(s)} fight={FIGHT} onGoTo={onGoTo} onGoToStep={() => {}} onSpawns={() => {}} />);
  frame(s);
  await userEvent.setup().click(screen.getByRole("button", { name: `Next: ${buster?.title}` }));
  assert.deepEqual(onGoTo.mock.calls, [[buster]]);
});
