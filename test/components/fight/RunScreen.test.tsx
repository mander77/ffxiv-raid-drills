// RunScreen: the run, the full fight on the fight clock where you click your spots.
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { assert, beforeAll, test, vi } from "vitest";
import { RunScreen } from "../../../src/components/fight/RunScreen";
import { TooltipProvider } from "../../../src/components/ui/tooltip";
import { TEST_FIGHT } from "../../fixtures/testFight";
import { render, stubScreenMatrix } from "../../render";

beforeAll(stubScreenMatrix);

const FIGHT = TEST_FIGHT.fullFight.build("H1", "K7Q2", {});

test("the run shows your progress, and Quit hands back the fight so far", async () => {
  const onQuit = vi.fn();
  render(<RunScreen fight={FIGHT} you="H1" onDone={() => {}} onQuit={onQuit} />, { wrapper: TooltipProvider });
  assert.ok(await screen.findByText(`Mechanic 1 of ${FIGHT.segs.length}`));
  await userEvent.setup().click(screen.getByRole("button", { name: "Quit" }));
  assert.equal(onQuit.mock.calls.length, 1);
});

test("Pause covers the arena with Resume, and Resume plays on", async () => {
  render(<RunScreen fight={FIGHT} you="H1" onDone={() => {}} onQuit={() => {}} />, { wrapper: TooltipProvider });
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Pause" }));
  const resume = screen.getAllByRole("button", { name: "Resume" });
  assert.equal(resume.length, 2, "the bar's Resume and the one over the arena");
  await user.click(resume[1]);
  assert.ok(screen.getByRole("button", { name: "Pause" }));
});

test("a result over the arena goes when the next mechanic starts", async () => {
  // happy-dom runs no CSS animation, so the result's fade never hides it: only the clock does.
  vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance"] });
  try {
    render(<RunScreen fight={FIGHT} you="H1" onDone={() => {}} onQuit={() => {}} />, { wrapper: TooltipProvider });
    // No click: the first step goes by, too slow.
    const second = `Mechanic 2 of ${FIGHT.segs.length}`;
    let slow = false;
    for (let ms = 0; ms < 30_000 && !screen.queryByText(second); ms += 100) {
      await act(() => vi.advanceTimersByTimeAsync(100));
      slow ||= screen.queryByText("✗ Too slow") !== null;
    }
    assert.ok(slow, "the missed step showed Too slow");
    assert.ok(screen.getByText(second), "the next mechanic started");
    assert.isNull(screen.queryByText("✗ Too slow"));
  } finally {
    vi.useRealTimers();
  }
});
