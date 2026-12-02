// QuickRound: Pressure's quick round of timed cards.
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { assert, beforeEach, test, vi } from "vitest";
import { QuickRound } from "../../../src/components/pressure/QuickRound";
import { QUICK_SIZE } from "../../../src/lib/pressure";
import { usePressureStore } from "../../../src/stores/pressure";
import { useProgressStore } from "../../../src/stores/progress";
import { useSlotStore } from "../../../src/stores/slot";
import { render } from "../../render";

beforeEach(() => {
  useSlotStore.setState({ slot: "H1" });
  useProgressStore.getState().reset("m11s");
  usePressureStore.setState({ secs: 6 });
});

test("it asks one card at a time, and Next goes on to the next", async () => {
  render(<QuickRound onBack={() => {}} />);
  assert.ok(screen.getByText(new RegExp(`Card 1 of ${QUICK_SIZE}`)));
  const user = userEvent.setup();
  await user.click(within(screen.getByRole("group", { name: "Answers" })).getAllByRole("button")[0]);
  await user.click(screen.getByRole("button", { name: "Next" }));
  assert.ok(screen.getByText(new RegExp(`Card 2 of ${QUICK_SIZE}`)));
});

test("Quit goes back to the start", async () => {
  const onBack = vi.fn();
  render(<QuickRound onBack={onBack} />);
  await userEvent.setup().click(screen.getByRole("button", { name: "Quit" }));
  assert.equal(onBack.mock.calls.length, 1);
});
