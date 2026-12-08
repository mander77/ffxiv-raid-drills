// FightScreen: the full fight on the fight clock, the run and the player.
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { assert, beforeAll, test, vi } from "vitest";
import { FightScreen } from "../../../src/components/pressure/FightScreen";
import { TooltipProvider } from "../../../src/components/ui/tooltip";
import { TEST_FIGHT } from "../../fixtures/testFight";
import { render, stubScreenMatrix } from "../../render";

beforeAll(stubScreenMatrix);

const FIGHT = TEST_FIGHT.fullFight.build("H1", "K7Q2", {});

test("the player opens paused at its moment, on the mechanic there", () => {
  const seg = FIGHT.segs[0];
  render(<FightScreen mode="watch" fight={FIGHT} slot="H1" startTime={seg.from + 0.1} onDone={() => {}} />, { wrapper: TooltipProvider });
  assert.ok(screen.getByRole("button", { name: "Play" }), "paused");
  assert.ok(screen.getByRole("heading", { name: seg.title }));
});

test("the run shows your progress, and Quit hands back the fight so far", async () => {
  const onQuit = vi.fn();
  render(<FightScreen mode="run" fight={FIGHT} slot="H1" onDone={() => {}} onQuit={onQuit} />, { wrapper: TooltipProvider });
  assert.ok(await screen.findByText(`Mechanic 1 of ${FIGHT.segs.length}`));
  await userEvent.setup().click(screen.getByRole("button", { name: "Quit" }));
  assert.equal(onQuit.mock.calls.length, 1);
});
