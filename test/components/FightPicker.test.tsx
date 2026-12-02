// FightPicker: the header's fight menu, with two fights: M11S and a made-up test fight
// (test/fixtures/testFight), added to the list of fights and nowhere else.
import { screen, waitFor } from "@testing-library/react";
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

test("the header's fight picker opens the same tab in the other fight", async () => {
  open("/m11s/timeline/n-3");
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: /Fight: M11S/ }));
  await user.click(screen.getByRole("menuitem", { name: /TEST/ }));
  await waitFor(() => assert.equal(where(), "/test/timeline/n-0"));
});
