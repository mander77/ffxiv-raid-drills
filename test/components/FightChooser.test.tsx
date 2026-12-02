// FightChooser, with two fights: M11S and a made-up test fight (test/fixtures/testFight). An
// address with no fight asks you to pick one.
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { assert, beforeAll, test, vi } from "vitest";
import { App } from "../../src/App";
import type { FightData } from "../../src/data/fights/types";
import { renderAt, stubScreenMatrix, where } from "../render";

vi.mock("../../src/data/fights", async () => {
  const { M11S } = await import("../../src/data/fights/m11s");
  const { TEST_FIGHT } = await import("../fixtures/testFight");
  const FIGHTS: readonly FightData[] = [M11S, TEST_FIGHT];
  return { FIGHTS, fightById: (id: string | undefined) => FIGHTS.find((f) => f.id === id) };
});

beforeAll(stubScreenMatrix);
const open = (path: string) => renderAt(path, <App />);

test("an address with no fight asks for one, then opens the same page in it", async () => {
  open("/learn/k-sword");
  assert.ok(screen.getByRole("heading", { name: "Pick a Fight" }));
  await userEvent.setup().click(screen.getByRole("link", { name: /M11S/ }));
  // Every page but Home loads from its own file, so the tests wait for the page to draw.
  assert.ok(await screen.findByText("The boss jumps to the SWORD. Where do you go?"));
  assert.equal(where(), "/m11s/learn/k-sword");
});

test("Home with no fight asks for one too", () => {
  open("/");
  assert.ok(screen.getByRole("heading", { name: "Pick a Fight" }));
  assert.ok(screen.getByRole("link", { name: /TEST/ }));
});
