// Challenge: the start screen, a quick round and the run, on the made-up test fight. M11S's 12-card
// round and its picks are in test/data/fights/m11s/pages.test.tsx. The player is the Watch tab
// (WatchPage.test.tsx).
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { InitialEntry } from "react-router";
import { assert, beforeAll, beforeEach, test } from "vitest";
import { ChallengePage } from "../../src/pages/ChallengePage";
import { roundOf, scoresOf, useProgressStore } from "../../src/stores/progress";
import { useSettingsStore } from "../../src/stores/settings";
import { TEST_FIGHT } from "../fixtures/testFight";
import { openRoute, resetStores, stubScreenMatrix, where } from "../render";

beforeAll(stubScreenMatrix);
beforeEach(() => {
  resetStores();
  useSettingsStore.setState({ secs: 6, pauseAtMechanics: false, choices: {}, speed: 1 });
});
const open = (path: InitialEntry) =>
  openRoute(path, {
    "/challenge": <ChallengePage />,
  });

test("the start screen offers the quick round and the full fight", () => {
  open("/challenge");
  assert.ok(screen.getByText("Timed Questions"));
  assert.ok(screen.getByText("The Whole Fight on the Clock"));
  assert.ok(screen.getByRole("button", { name: "Start the Run" }));
  assert.equal(screen.queryByRole("button", { name: "Watch the Correct Moves" }), null, "the player is the Watch tab");
});

test("the seconds to decide are saved", async () => {
  open("/challenge");
  await userEvent.setup().click(screen.getByRole("radio", { name: "10" }));
  assert.equal(useSettingsStore.getState().secs, 10);
});

test("a quick round asks the fight's timed cards, at most 12, and an answer counts in its score only", async () => {
  // The test fight has two cards: one Learn card and one Timeline card.
  open("/challenge");
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Start" }));
  assert.ok(screen.getByText(/Card 1 of 2/));
  assert.ok(screen.getByText("Read"), "the timer starts with the time to read");
  const answers = within(screen.getByRole("group", { name: "Answers" })).getAllByRole("button");
  await user.click(answers[0]);
  const scores = Object.values(scoresOf(useProgressStore.getState(), TEST_FIGHT.id, "H1"));
  assert.deepEqual(
    scores.map((s) => s.seen),
    [1],
  );
  assert.equal(roundOf(useProgressStore.getState(), TEST_FIGHT.id, "learn").done, 0, "no Learn round");
  await user.click(screen.getByRole("button", { name: "Next" }));
  assert.ok(screen.getByText(/Card 2 of 2/));
});

test("Quit ends a quick round and goes back to the start", async () => {
  open("/challenge");
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Start" }));
  await user.click(screen.getByRole("button", { name: "Quit" }));
  assert.ok(screen.getByText("Timed Questions"));
  assert.equal(screen.queryByText(/Card 1 of/), null);
});

test("Start the run opens the run on /challenge, and Quit with no answer goes back", async () => {
  open("/challenge");
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Start the Run" }));
  assert.equal(where(), "/challenge");
  assert.ok(await screen.findByText(/Mechanic 1 of \d+/), "the first frame shows your progress");
  assert.ok(screen.getByRole("region", { name: "Casts coming up" }), "the casts coming up, as in the player");
  await user.click(screen.getByRole("button", { name: "Quit" }));
  assert.ok(screen.getByText("Timed Questions"));
});

test("Watch's Run This Fight opens the run of that fight, and the address keeps no run", async () => {
  open({ pathname: "/challenge", state: { run: { code: "K7Q2", choices: {} } } });
  assert.ok(await screen.findByText(/Mechanic 1 of \d+/), "the run, not the start screen");
  assert.equal(screen.queryByText("Timed Questions"), null);
});

test("a state that is not a run opens the start screen", () => {
  open({ pathname: "/challenge", state: { run: "K7Q2" } });
  assert.ok(screen.getByText("Timed Questions"));
});
