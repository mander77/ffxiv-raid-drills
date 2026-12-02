// FightPlayBar: the play bar of Watch the Correct Moves.
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { assert, test, vi } from "vitest";
import { FightPlayBar, type FightPlayBarProps } from "../../../src/components/pressure/FightPlayBar";
import { TooltipProvider } from "../../../src/components/ui/tooltip";

/** The bar with every handler noted, and its props overridden by `props`. */
function drawBar(props: Partial<FightPlayBarProps> = {}) {
  const on = { onPlay: vi.fn(), onSeek: vi.fn(), onSpeed: vi.fn(), onRestart: vi.fn(), onNewFight: vi.fn() };
  render(<FightPlayBar end={600} marks={[{ t: 46, name: "Assault Evolved" }]} paused speed={1} {...on} {...props} />, {
    wrapper: TooltipProvider,
  });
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
  const on = drawBar();
  await userEvent.setup().click(screen.getByRole("button", { name: "Jump to Assault Evolved" }));
  assert.deepEqual(on.onSeek.mock.calls, [[46]]);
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
