// FightChooser, with two fights: M11S and a made-up test fight (test/fixtures/testFight). An
// address with no fight asks you to pick one.
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { assert, beforeAll, test, vi } from "vitest";
import type { FightEntry } from "../../src/data/fights";
import { renderAppAt, stubScreenMatrix, where } from "../render";

// The catalogue lists both fights; loading one still goes through the real loadFight.
vi.mock("../../src/data/fights", async (importOriginal) => {
  // TS note: typeof import("...") is the type of a whole module, so importOriginal knows its exports.
  const real = await importOriginal<typeof import("../../src/data/fights")>();
  const { M11S } = await import("../../src/data/fights/m11s");
  const { TEST_FIGHT } = await import("../fixtures/testFight");
  const FIGHTS: readonly FightEntry[] = [M11S, TEST_FIGHT].map((f) => ({ id: f.id, info: f.info, load: async () => f }));
  return { ...real, FIGHTS, fightById: (id: string | undefined) => FIGHTS.find((f) => f.id === id) };
});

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
