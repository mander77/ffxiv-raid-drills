// Pressure: the start screen, a quick round, the run, and a shared link to the player, on the
// made-up test fight. M11S's 12-card round and its picks are in
// test/data/fights/m11s/pages.test.tsx.
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { assert, beforeAll, beforeEach, test } from "vitest";
import { playerLink } from "../../src/lib/pressure";
import { PressurePage } from "../../src/pages/PressurePage";
import { usePressureStore } from "../../src/stores/pressure";
import { roundOf, scoresOf, useProgressStore } from "../../src/stores/progress";
import { TEST_FIGHT } from "../fixtures/testFight";
import { openRoute, resetStores, stubScreenMatrix, where } from "../render";

beforeAll(stubScreenMatrix);
beforeEach(() => {
  resetStores();
  usePressureStore.setState({ secs: 6, pauseAtMechanics: false, choices: {}, speed: 1 });
});
const open = (path: string) =>
  openRoute(path, {
    "/pressure/:code?/:picks?": <PressurePage />,
  });

test("the start screen offers the quick round and the full fight", () => {
  open("/pressure");
  assert.ok(screen.getByText("Timed Questions"));
  assert.ok(screen.getByText("The Whole Fight on the Clock"));
  assert.ok(screen.getByRole("button", { name: "Start the Run" }));
  assert.ok(screen.getByRole("button", { name: "Watch the Correct Moves" }));
});

test("the seconds to decide are saved", async () => {
  open("/pressure");
  await userEvent.setup().click(screen.getByRole("radio", { name: "10" }));
  assert.equal(usePressureStore.getState().secs, 10);
});

test("a quick round asks the fight's timed cards, at most 12, and an answer counts in its score only", async () => {
  // The test fight has two cards: one Learn card and one Timeline card.
  open("/pressure");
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
  open("/pressure");
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Start" }));
  await user.click(screen.getByRole("button", { name: "Quit" }));
  assert.ok(screen.getByText("Timed Questions"));
  assert.equal(screen.queryByText(/Card 1 of/), null);
});

test("Start the run opens the run on /pressure, and Quit with no answer goes back", async () => {
  open("/pressure");
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Start the Run" }));
  assert.equal(where(), "/pressure");
  assert.ok(await screen.findByText(/Mechanic 1 of \d+/), "the first frame shows your progress");
  assert.ok(screen.getByRole("region", { name: "Casts coming up" }), "the casts coming up, as in the player");
  await user.click(screen.getByRole("button", { name: "Quit" }));
  assert.ok(screen.getByText("Timed Questions"));
});

test("Watch the correct moves opens the player at a new fight's address", async () => {
  open("/pressure");
  await userEvent.setup().click(screen.getByRole("button", { name: "Watch the Correct Moves" }));
  assert.match(where() ?? "", /^\/pressure\/[2-9A-HJ-NP-Z]{4}$/);
  assert.ok(screen.getByRole("slider", { name: "Fight time" }));
});

test("a shared link opens the player paused at its moment, on its mechanic", () => {
  open("/pressure/K7Q2?t=46");
  assert.ok(screen.getByRole("button", { name: "Play" }), "paused");
  assert.ok(screen.getByRole("heading", { name: "Test Look Ahead" }));
  assert.ok(screen.getByText(/Paused/));
});

test("the slider shows the fight time, and its keys are its own", async () => {
  open("/pressure/K7Q2?t=46");
  const user = userEvent.setup();
  const slider = screen.getByRole("slider", { name: "Fight time" });
  await waitFor(() => assert.equal(slider.getAttribute("aria-valuenow"), "46"));
  slider.focus();
  await user.keyboard("{ArrowRight}");
  // One step on, not 5 seconds: the window's arrow keys leave the slider alone.
  await waitFor(() => assert.equal(slider.getAttribute("aria-valuenow"), "46.1"));
  await user.keyboard(" ");
  assert.ok(screen.getByRole("button", { name: "Play" }), "Space on the slider does not play");
});

test("a tick under the slider names its mechanic, and a click goes there", async () => {
  open("/pressure/K7Q2?t=46");
  const user = userEvent.setup();
  const tick = screen.getByRole("button", { name: "Jump to Test Split Stack" });
  await user.hover(tick);
  assert.ok(await screen.findByRole("tooltip", { name: "Test Split Stack" }));
  await user.click(tick);
  assert.ok(screen.getByRole("heading", { name: "Test Split Stack" }));
});

test("a link with a broken code opens the start screen", () => {
  open("/pressure/NOPE1");
  assert.equal(where(), "/pressure");
});

test("the player's address holds the code and the moment; a fight with no picks adds none", () => {
  assert.equal(playerLink(TEST_FIGHT, "K7Q2", {}), "/pressure/K7Q2");
  assert.equal(playerLink(TEST_FIGHT, "K7Q2", {}, 48.24), "/pressure/K7Q2?t=48.2");
});

test("between mechanics, Jump to next mechanic goes to the mechanic named above it", async () => {
  // Test Spread's second time ends at 0:30; Test Look Ahead starts at 0:40.
  open("/pressure/K7Q2?t=35");
  // The panel fills in the next mechanic on the first frame of the fight clock.
  assert.ok(await screen.findByText(/Next mechanic: Test Look Ahead/));
  await userEvent.setup().click(screen.getByRole("button", { name: "Jump to Next Mechanic" }));
  assert.ok(screen.getByRole("heading", { name: "Test Look Ahead" }));
});

test("in the player the step chips are buttons: a click goes to that step, paused", async () => {
  open("/pressure/K7Q2?t=46");
  const steps = within(screen.getByRole("list", { name: "Steps" }));
  assert.equal(steps.getByRole("button", { name: "Step 1" }).getAttribute("aria-current"), "step", "the step asked");
  await userEvent.setup().click(steps.getByRole("button", { name: "Step 3" }));
  assert.ok(screen.getByRole("heading", { name: "Test Look Ahead" }));
  // The player shows the step on the next frame of the fight clock, so wait for it.
  assert.ok(await screen.findByText("Step 3 of 3", { exact: false }));
  assert.ok(screen.getByRole("button", { name: "Play" }), "paused");
  assert.equal(steps.getByRole("button", { name: /^Step 3/ }).getAttribute("aria-current"), "step");
});
