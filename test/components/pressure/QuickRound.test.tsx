// QuickRound: Pressure's quick round of timed cards.
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { assert, beforeEach, test, vi } from "vitest";
import { QuickRound } from "../../../src/components/pressure/QuickRound";
import { QUICK_SIZE } from "../../../src/lib/pressure";
import { usePressureStore } from "../../../src/stores/pressure";
import { TEST_FIGHT } from "../../fixtures/testFight";
import { render, resetStores } from "../../render";

/** The cards in a round of the test fight, which has fewer than QUICK_SIZE. */
const SIZE = Math.min(QUICK_SIZE, TEST_FIGHT.learnCards.length + TEST_FIGHT.timelineCards.length);

beforeEach(() => {
  resetStores();
  usePressureStore.setState({ secs: 6 });
});

test("it asks one card at a time, and Next goes on to the next", async () => {
  render(<QuickRound onBack={() => {}} />);
  assert.ok(screen.getByText(new RegExp(`Card 1 of ${SIZE}`)));
  const user = userEvent.setup();
  await user.click(within(screen.getByRole("group", { name: "Answers" })).getAllByRole("button")[0]);
  await user.click(screen.getByRole("button", { name: "Next" }));
  assert.ok(screen.getByText(new RegExp(`Card 2 of ${SIZE}`)));
  assert.equal(
    document.activeElement,
    within(screen.getByRole("status")).getByRole("heading", { level: 2 }),
    "the new card's question takes the focus from the Next that went",
  );
});

test("Quit goes back to the start", async () => {
  const onBack = vi.fn();
  render(<QuickRound onBack={onBack} />);
  await userEvent.setup().click(screen.getByRole("button", { name: "Quit" }));
  assert.equal(onBack.mock.calls.length, 1);
});
