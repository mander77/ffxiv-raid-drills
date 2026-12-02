// DrillScreen: one try at a Practice mechanic.
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { assert, beforeAll, test, vi } from "vitest";
import { DrillScreen, type DrillScreenProps } from "../../../src/components/practice/DrillScreen";
import { TooltipProvider } from "../../../src/components/ui/tooltip";
import { DRILLS } from "../../../src/data/fights/m11s/drills";
import { buildPattern, drillFor } from "../../../src/lib/practice";
import { renderAt, stubScreenMatrix } from "../../render";

beforeAll(stubScreenMatrix);

const ITEM = [...DRILLS].sort((a, b) => a.order - b.order).find((d) => drillFor(d, "H1"));

/** The screen of the first mechanic for H1, with every handler noted. */
function drawScreen(): Pick<DrillScreenProps, "onReset" | "onNextMechanic"> {
  if (!ITEM) throw new Error("no drill for H1");
  const on = { onReset: vi.fn(), onNextMechanic: vi.fn() };
  renderAt(
    "/practice",
    <DrillScreen
      item={ITEM}
      pattern={buildPattern(ITEM, "H1", "K7Q2")}
      tryKey="first"
      i={0}
      count={DRILLS.length}
      canChange
      onScore={() => {}}
      onNewPattern={() => {}}
      onReplaySpawns={() => {}}
      onPick={() => {}}
      {...on}
    />,
    { wrapper: TooltipProvider },
  );
  return on;
}

test("it names the mechanic and asks its first step", () => {
  drawScreen();
  assert.ok(screen.getByRole("heading", { name: ITEM?.title }));
  assert.ok(screen.getByRole("button", { name: "Show Me" }));
});

test("Reset starts the try again", async () => {
  const on = drawScreen();
  await userEvent.setup().click(screen.getByRole("button", { name: "Reset" }));
  assert.equal(vi.mocked(on.onReset).mock.calls.length, 1);
});
