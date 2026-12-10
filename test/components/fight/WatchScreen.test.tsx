// WatchScreen: Watch the Correct Moves, the full fight on the fight clock, played like a video.
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { assert, beforeAll, test, vi } from "vitest";
import { WatchScreen } from "../../../src/components/fight/WatchScreen";
import { TooltipProvider } from "../../../src/components/ui/tooltip";
import { TEST_FIGHT } from "../../fixtures/testFight";
import { render, stubScreenMatrix } from "../../render";

beforeAll(stubScreenMatrix);

const FIGHT = TEST_FIGHT.fullFight.build("H1", "K7Q2", {});

const noop = () => {};

test("the player opens paused at its moment, on the mechanic there", () => {
  const seg = FIGHT.segs[0];
  render(<WatchScreen fight={FIGHT} you="H1" startTime={seg.from + 0.1} speed={1} onSpeed={noop} onDone={noop} onNewFight={noop} />, {
    wrapper: TooltipProvider,
  });
  assert.ok(screen.getByRole("button", { name: "Play" }), "paused");
  assert.ok(screen.getByText("Paused"));
  assert.ok(screen.getByRole("heading", { name: seg.title }));
});

test("Space plays and pauses, and tells the address the moment it paused at", async () => {
  const onPause = vi.fn();
  render(<WatchScreen fight={FIGHT} you="H1" startTime={10} speed={1} onSpeed={noop} onDone={noop} onPause={onPause} onNewFight={noop} />, {
    wrapper: TooltipProvider,
  });
  const user = userEvent.setup();
  await user.keyboard(" ");
  assert.deepEqual(onPause.mock.calls.at(-1), [null], "playing");
  assert.isNull(screen.queryByText("Paused"));
  await user.keyboard(" ");
  assert.isNumber(onPause.mock.calls.at(-1)?.[0], "paused at a moment");
  assert.ok(screen.getByText("Paused"));
});

test("paused at the end of a mechanic, Enter goes on to a crowd mechanic you do not play", async () => {
  const last = FIGHT.segs[FIGHT.segs.length - 1];
  const buster = FIGHT.crowd?.[0];
  const onPause = vi.fn();
  render(
    <WatchScreen
      fight={FIGHT}
      you="H1"
      startTime={last.due[last.due.length - 1] + 1}
      speed={1}
      onSpeed={noop}
      onDone={noop}
      onPause={onPause}
      onNewFight={noop}
    />,
    { wrapper: TooltipProvider },
  );
  // The first frame gives the correct moves the clock opened past.
  assert.ok(await screen.findByRole("button", { name: `Next: ${buster?.title}` }));
  await userEvent.setup().keyboard("{Enter}");
  assert.deepEqual(onPause.mock.calls.at(-1), [buster?.from]);
  assert.ok(await screen.findByRole("heading", { name: buster?.title }));
  assert.ok(screen.getByText("You do not resolve this mechanic."));
});
