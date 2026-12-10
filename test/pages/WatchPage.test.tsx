// Watch: the player, Watch the Correct Moves, on the made-up test fight. M11S's picks in a link
// are in test/data/fights/m11s/pages.test.tsx.
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { assert, beforeAll, beforeEach, test } from "vitest";
import { WatchPage } from "../../src/pages/WatchPage";
import { useSettingsStore } from "../../src/stores/settings";
import { openRoute, resetStores, stubScreenMatrix, where } from "../render";

beforeAll(stubScreenMatrix);
beforeEach(() => {
  resetStores();
  useSettingsStore.setState({ choices: {}, speed: 1 });
});
const open = (path: string) =>
  openRoute(path, {
    "/watch": <WatchPage />,
  });

test("the Watch tab opens the player at once, on a new fight with your saved picks", () => {
  open("/watch");
  assert.match(where(), /^\/watch\/[2-9A-HJ-NP-Z]{4}$/);
  assert.ok(screen.getByRole("slider", { name: "Fight time" }));
  assert.ok(screen.getByRole("button", { name: "Pause" }), "it plays at once");
});

test("a shared link opens the player paused at its moment, on its mechanic", () => {
  open("/watch/K7Q2?t=46");
  assert.ok(screen.getByRole("button", { name: "Play" }), "paused");
  assert.ok(screen.getByRole("heading", { name: "Test Look Ahead" }));
  assert.ok(screen.getByText(/Paused/));
});

test("the slider shows the fight time, and its keys are its own", async () => {
  open("/watch/K7Q2?t=46");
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
  open("/watch/K7Q2?t=46");
  const user = userEvent.setup();
  const tick = screen.getByRole("button", { name: "Jump to Test Split Stack" });
  await user.hover(tick);
  assert.ok(await screen.findByRole("tooltip", { name: "Test Split Stack" }));
  await user.click(tick);
  assert.ok(screen.getByRole("heading", { name: "Test Split Stack" }));
});

test("a link with a broken code opens a new fight", () => {
  open("/watch/NOPE1");
  assert.match(where(), /^\/watch\/[2-9A-HJ-NP-Z]{4}$/);
});

test("a paused moment goes in the address, so a copied link opens it", async () => {
  open("/watch/K7Q2?t=46");
  await userEvent.setup().click(screen.getByRole("button", { name: "Jump to Test Split Stack" }));
  assert.match(where(), /^\/watch\/K7Q2\?t=[\d.]+$/);
  assert.notEqual(where(), "/watch/K7Q2?t=46");
});

test("between mechanics, Jump to next mechanic goes to the mechanic named above it", async () => {
  // Test Stack hits at 0:35 and stays on the arena until 0:38; Test Look Ahead starts at 0:40.
  open("/watch/K7Q2?t=39");
  // The panel fills in the next mechanic on the first frame of the fight clock.
  assert.ok(await screen.findByText(/Next mechanic: Test Look Ahead/));
  await userEvent.setup().click(screen.getByRole("button", { name: "Jump to Next Mechanic" }));
  assert.ok(screen.getByRole("heading", { name: "Test Look Ahead" }));
});

test("in the player the step chips are buttons: a click goes to that step, paused", async () => {
  open("/watch/K7Q2?t=46");
  const steps = within(screen.getByRole("list", { name: "Steps" }));
  assert.equal(steps.getByRole("button", { name: "Step 1" }).getAttribute("aria-current"), "step", "the step asked");
  await userEvent.setup().click(steps.getByRole("button", { name: "Step 3" }));
  assert.ok(screen.getByRole("heading", { name: "Test Look Ahead" }));
  // The player shows the step on the next frame of the fight clock, so wait for it.
  assert.ok(await screen.findByText("Step 3 of 3", { exact: false }));
  assert.ok(screen.getByRole("button", { name: "Play" }), "paused");
  assert.equal(steps.getByRole("button", { name: /^Step 3/ }).getAttribute("aria-current"), "step");
});
