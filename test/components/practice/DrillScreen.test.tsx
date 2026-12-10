// DrillScreen: one try at a Practice mechanic.
import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, assert, beforeAll, test, vi } from "vitest";
import { DrillScreen, type DrillScreenProps } from "../../../src/components/practice/DrillScreen";
import { TooltipProvider } from "../../../src/components/ui/tooltip";
import { buildPattern, drillsFor } from "../../../src/lib/practice";
import { TEST_FIGHT } from "../../fixtures/testFight";
import { renderAt, resetStores, stubScreenMatrix } from "../../render";

beforeAll(stubScreenMatrix);
afterEach(() => resetStores());

const ITEM = drillsFor(TEST_FIGHT.drills, "H1")[0];

/** A mechanic of many steps. */
const MANY = TEST_FIGHT.drills.find((d) => d.id === "t-look");

/** The screen of a mechanic for H1 (the first one unless named), with every handler noted. */
function drawScreen(drill = ITEM): Pick<DrillScreenProps, "onReset" | "onNextMechanic" | "onWatch"> {
  if (!drill) throw new Error("no drill for H1");
  const on = { onReset: vi.fn(), onNextMechanic: vi.fn(), onWatch: vi.fn() };
  renderAt(
    "/practice",
    <DrillScreen
      drill={drill}
      pattern={buildPattern(drill, "H1", "K7Q2")}
      tryKey="first"
      index={0}
      count={TEST_FIGHT.drills.length}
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

test("the mechanic's kind is the one your job type plays", () => {
  drawScreen();
  const panel = screen.getByRole("region", { name: "The mechanic" });
  assert.ok(within(panel).getByText("Spread"));
  cleanup();
  resetStores("MT");
  drawScreen();
  const tankPanel = screen.getByRole("region", { name: "The mechanic" });
  assert.ok(within(tankPanel).getByText("Shared Tank Buster"));
  assert.isNull(within(tankPanel).queryByText("Spread"));
});

test("Reset starts the try again", async () => {
  const on = drawScreen();
  await userEvent.setup().click(screen.getByRole("button", { name: "Reset" }));
  assert.equal(vi.mocked(on.onReset).mock.calls.length, 1);
});

test("one live region stays on screen through every state of the bar, so a screen reader reads each result once", async () => {
  if (!MANY) throw new Error("no t-look");
  drawScreen(MANY);
  const user = userEvent.setup();
  /** The screen's live regions. The test's own address, an <output>, is not one. */
  const regions = (): Element[] => [...document.querySelectorAll("[role=status], [aria-live], [role=alert]")];
  const live = regions()[0];
  assert.deepEqual(regions(), [live], "the question");

  const steps = buildPattern(MANY, "H1", "K7Q2").scene.steps.length;
  for (let s = 0; s < steps; s++) {
    // The arena's corner is off every spot.
    fireEvent.click(screen.getByRole("img", { name: /Arena map/ }), { clientX: -40, clientY: -40 });
    if (s < steps - 1) {
      assert.match(live.textContent ?? "", /^Not there\./);
      assert.deepEqual(regions(), [live], "a step's result");
      await user.click(screen.getByRole("button", { name: "Next Step" }));
    }
  }
  assert.equal(live.textContent, `0 of ${steps} correct`);
  assert.deepEqual(regions(), [live], "the try's result");

  await user.click(within(screen.getByRole("list", { name: "Steps" })).getAllByRole("button", { name: /^Step \d/ })[1]);
  assert.equal(live.textContent, `Step 2/${steps} Not there`);
  assert.deepEqual(regions(), [live], "a step under review");
});

test("a new state of the bar draws its buttons new, so the tooltip of the one you clicked does not stay open", async () => {
  if (!MANY) throw new Error("no t-look");
  drawScreen(MANY);
  const reset = screen.getByRole("button", { name: "Reset" });
  fireEvent.click(screen.getByRole("img", { name: /Arena map/ }), { clientX: -40, clientY: -40 });
  assert.notEqual(screen.getByRole("button", { name: "Reset" }), reset);
});

test("Watch in the Fight is in the bar over the list of mechanics, from the first step on", async () => {
  const on = drawScreen();
  await userEvent.setup().click(screen.getByRole("button", { name: "Watch in the Fight" }));
  assert.equal(vi.mocked(on.onWatch).mock.calls.length, 1);
});
