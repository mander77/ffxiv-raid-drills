// Challenge: the start screen, a quick round and the run, on the made-up test fight. M11S's 12-card
// round and its picks are in test/data/fights/m11s/pages.test.tsx. The player is the Watch tab
// (WatchPage.test.tsx).
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { InitialEntry } from "react-router";
import { assert, beforeAll, beforeEach, test } from "vitest";
import { QUICK_SIZE } from "../../src/lib/quickRound";
import { ChallengePage } from "../../src/pages/ChallengePage";
import { roundOf, scoresOf, useProgressStore } from "../../src/stores/progress";
import { useSettingsStore } from "../../src/stores/settings";
import { TEST_FIGHT } from "../fixtures/testFight";
import { openRoute, resetStores, stubScreenMatrix, where } from "../render";

/** The quick round of the test fight: each of its cards, at most QUICK_SIZE. */
const SIZE = Math.min(QUICK_SIZE, TEST_FIGHT.learnCards.length + TEST_FIGHT.timelineCards.length);

beforeAll(stubScreenMatrix);
beforeEach(() => {
  resetStores();
  useSettingsStore.setState({ secs: 6, pauseAtMechanics: false, choices: {}, speed: 1 });
});
const open = (path: InitialEntry) =>
  openRoute(path, {
    "/challenge/:mode?": <ChallengePage />,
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
  open("/challenge");
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Start the Quick Round" }));
  assert.ok(screen.getByText(`Card 1 of ${SIZE}`, { exact: false }));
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
  assert.ok(screen.getByText(`Card 2 of ${SIZE}`, { exact: false }));
});

test("the quick round has its own address, and Quit goes back to the start", async () => {
  open("/challenge");
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Start the Quick Round" }));
  assert.equal(where(), "/challenge/quick");
  await user.click(screen.getByRole("button", { name: "Quit" }));
  assert.equal(where(), "/challenge");
  assert.ok(screen.getByText("Timed Questions"));
  assert.equal(screen.queryByText(/Card 1 of/), null);
});

test("Start the run opens the run on /challenge/run, and Quit with no answer goes back", async () => {
  open("/challenge");
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Start the Run" }));
  // The fight on the clock loads from its own file, so wait for its first frame.
  assert.ok(await screen.findByText(/Mechanic 1 of \d+/), "the first frame shows your progress");
  assert.equal(where(), "/challenge/run");
  assert.ok(screen.getByRole("region", { name: "Casts coming up" }), "the casts coming up, as in the player");
  await user.click(screen.getByRole("button", { name: "Quit" }));
  assert.equal(where(), "/challenge");
  assert.ok(screen.getByText("Timed Questions"));
});

// A reload, or a link: the address alone starts a new one, and Quit puts the start in its place.
test.each([
  ["/challenge/quick", new RegExp(`Card 1 of ${SIZE}`)],
  ["/challenge/run", /Mechanic 1 of \d+/],
])("%s opens a new one, and Quit goes to the start", async (path, first) => {
  open(path);
  assert.ok(await screen.findByText(first));
  await userEvent.setup().click(screen.getByRole("button", { name: "Quit" }));
  assert.equal(where(), "/challenge");
  assert.ok(screen.getByText("Timed Questions"));
});

test("an address that is not a quick round or a run opens the start", () => {
  open("/challenge/pressure");
  assert.equal(where(), "/challenge");
  assert.ok(screen.getByText("Timed Questions"));
});

test("Watch's Run This Fight opens the run of that fight", async () => {
  open({ pathname: "/challenge/run", state: { run: { code: "K7Q2", choices: {} } } });
  assert.ok(await screen.findByText(/Mechanic 1 of \d+/), "the run, not the start screen");
  assert.equal(screen.queryByText("Timed Questions"), null);
});

test("a state that is not a run starts a new run", async () => {
  open({ pathname: "/challenge/run", state: { run: "K7Q2" } });
  assert.ok(await screen.findByText(/Mechanic 1 of \d+/));
});
