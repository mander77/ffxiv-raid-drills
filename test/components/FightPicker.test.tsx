// FightPicker: the header's fight menu, with two fights: M11S and a made-up test fight
// (test/fixtures/testFight), added to the list of fights and nowhere else.
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { assert, beforeAll, test, vi } from "vitest";
import { FIGHTS, type FightEntry, loadFight } from "../../src/data/fights";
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
// A click opens the other fight. Its data is loaded first, so the new page draws at once: a test
// cannot await the router's wait for a load that starts inside a click.
beforeAll(async () => {
  await Promise.all(FIGHTS.map(loadFight));
});

test("the header's fight picker opens the same tab in the other fight", async () => {
  await renderAppAt("/m11s/timeline/n-3");
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: /Fight: M11S/ }));
  await user.click(screen.getByRole("menuitem", { name: /TEST/ }));
  await waitFor(() => assert.equal(where(), "/test/timeline/n-0"));
});
