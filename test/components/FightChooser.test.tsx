// FightChooser, with two fights: M11S and a made-up test fight (test/fixtures/testFight). An
// address with no fight asks you to pick one.
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { assert, beforeAll, test, vi } from "vitest";
import { stubScreenMatrix, where } from "../render";
import { renderAppAt } from "../renderApp";

// The catalogue lists both fights (test/twoFights.ts).
vi.mock("../../src/data/fights", async (importOriginal) => (await import("../twoFights")).twoFights(importOriginal));

beforeAll(stubScreenMatrix);

test("an address with no fight asks for one, then opens the same page in it", async () => {
  await renderAppAt("/learn/k-sword");
  assert.ok(screen.getByRole("heading", { name: "Pick a Fight" }));
  assert.equal(document.title, "Pick a Fight – FFXIV Raid Drills");
  // The link opens the fight, which waits for its data: React asks for an awaited act.
  await act(() => userEvent.setup().click(screen.getByRole("link", { name: /M11S/ })));
  // Every page but Home loads from its own file, so the tests wait for the page to draw.
  assert.ok(await screen.findByText("The boss jumps to the SWORD. Where do you go?"));
  assert.equal(where(), "/m11s/learn/k-sword");
  // The fight's own page names its fight in the title.
  assert.match(document.title, / – Learn – M11S – FFXIV Raid Drills$/);
});

test("Home with no fight asks for one too", async () => {
  await renderAppAt("/");
  assert.ok(screen.getByRole("heading", { name: "Pick a Fight" }));
  assert.ok(screen.getByRole("link", { name: /TEST/ }));
});
