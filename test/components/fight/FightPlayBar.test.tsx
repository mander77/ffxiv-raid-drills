// FightPlayBar: the play bar of Watch the Correct Moves.
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { assert, test, vi } from "vitest";
import { FightPlayBar, type FightPlayBarProps } from "../../../src/components/fight/FightPlayBar";
import { TooltipProvider } from "../../../src/components/ui/tooltip";
import { askTime, newFightState } from "../../../src/lib/fight";
import { TEST_FIGHT } from "../../fixtures/testFight";
import { renderOnClock } from "../../render";

const FIGHT = TEST_FIGHT.fullFight.build("H1", "K7Q2", {});

/** The bar with every handler noted, and its props overridden by `props`. With `t`, one frame of
    the fight clock runs at that time. */
function drawBar(props: Partial<FightPlayBarProps> = {}, t?: number) {
  const on = { onPlay: vi.fn(), onSeek: vi.fn(), onGoTo: vi.fn(), onSpeed: vi.fn(), onRestart: vi.fn(), onNewFight: vi.fn() };
  const frame = renderOnClock(
    <TooltipProvider>
      <FightPlayBar fight={FIGHT} paused speed={1} {...on} {...props} />
    </TooltipProvider>,
  );
  if (t !== undefined) {
    const s = newFightState("watch", FIGHT, { paused: true });
    s.time = t;
    frame(s);
  }
  return on;
}

test("paused, the button plays; playing, it pauses", async () => {
  const on = drawBar();
  await userEvent.setup().click(screen.getByRole("button", { name: "Play" }));
  assert.equal(on.onPlay.mock.calls.length, 1);
  drawBar({ paused: false });
  assert.ok(screen.getByRole("button", { name: "Pause" }));
});

test("a tick goes to its mechanic", async () => {
  const seg = FIGHT.segs[0];
  const on = drawBar();
  // A mechanic that comes twice has two ticks of the same name: the first is its first time.
  await userEvent.setup().click(screen.getAllByRole("button", { name: `Jump to ${seg.title}` })[0]);
  assert.deepEqual(on.onSeek.mock.calls, [[seg.from]]);
});

test("before the first mechanic, the row says so and Next Mechanic goes to the first one", async () => {
  const on = drawBar({}, 0);
  assert.ok(screen.getByText("Between mechanics"));
  assert.ok(screen.getByRole("button", { name: "Previous Mechanic" }).hasAttribute("disabled"));
  await userEvent.setup().click(screen.getByRole("button", { name: "Next Mechanic" }));
  assert.deepEqual(on.onGoTo.mock.calls, [[FIGHT.segs[0]]]);
});

test("during a mechanic, the row names it and its buttons go to the mechanics around it", async () => {
  assert.isAtLeast(FIGHT.segs.length, 3);
  const [first, seg, after] = FIGHT.segs;
  const on = drawBar({}, askTime(FIGHT, seg, 0));
  assert.ok(screen.getByText(seg.title, { selector: "p" }));
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Previous Mechanic" }));
  await user.click(screen.getByRole("button", { name: "Next Mechanic" }));
  assert.deepEqual(on.onGoTo.mock.calls, [[first], [after]]);
});

/** The test fight's crowd mechanic for H1: the tank buster, which only the tanks play. */
const crowdBuster = () => {
  const buster = FIGHT.crowd?.[0];
  if (!buster) throw new Error("The test fight has no crowd mechanic for H1");
  return buster;
};

test("a crowd mechanic you do not play has a tick, and Next Mechanic stops at it", async () => {
  const buster = crowdBuster();
  const on = drawBar({}, askTime(FIGHT, FIGHT.segs[FIGHT.segs.length - 1], 0));
  assert.ok(screen.getByRole("button", { name: `Jump to ${buster.title}` }));
  await userEvent.setup().click(screen.getByRole("button", { name: "Next Mechanic" }));
  assert.deepEqual(on.onGoTo.mock.calls, [[buster]]);
});

test("during a crowd mechanic, the row names it, and Previous Mechanic goes to the one before", async () => {
  const buster = crowdBuster();
  const on = drawBar({}, buster.from + 1);
  assert.ok(screen.getByText(buster.title, { selector: "p" }));
  assert.ok(screen.getByRole("button", { name: "Next Mechanic" }).hasAttribute("disabled"));
  await userEvent.setup().click(screen.getByRole("button", { name: "Previous Mechanic" }));
  assert.deepEqual(on.onGoTo.mock.calls, [[FIGHT.segs[FIGHT.segs.length - 1]]]);
});

test("after the last mechanic, Next Mechanic is off", () => {
  drawBar({}, FIGHT.end);
  assert.ok(screen.getByRole("button", { name: "Next Mechanic" }).hasAttribute("disabled"));
  assert.notOk(screen.getByRole("button", { name: "Previous Mechanic" }).hasAttribute("disabled"));
});

test("Start Over and New Fight each do their own", async () => {
  const on = drawBar();
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Start Over" }));
  await user.click(screen.getByRole("button", { name: "New Fight" }));
  assert.equal(on.onRestart.mock.calls.length, 1);
  assert.equal(on.onNewFight.mock.calls.length, 1);
});

test("the speed menu sets the speed", async () => {
  const on = drawBar();
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Speed: 1x" }));
  await user.click(screen.getByRole("menuitemradio", { name: "2x" }));
  assert.deepEqual(on.onSpeed.mock.calls, [[2]]);
});

test("the slider reads the time as the clock shows it, not in seconds", () => {
  drawBar({}, 83.4);
  const slider = screen.getByRole("slider", { name: "Fight time" });
  assert.match(slider.getAttribute("aria-valuetext") ?? "", /^1:23 of \d+:\d\d$/);
});
