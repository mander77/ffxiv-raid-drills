// FightPicker: the header's fight menu, with two fights: M11S and a made-up test fight
// (test/fixtures/testFight), added to the list of fights and nowhere else.
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { assert, beforeAll, test, vi } from "vitest";
import { stubScreenMatrix, where } from "../render";
import { renderAppAt } from "../renderApp";

// The catalogue lists both fights (test/twoFights.ts).
vi.mock("../../src/data/fights", async (importOriginal) => (await import("../twoFights")).twoFights(importOriginal));

beforeAll(stubScreenMatrix);

test("the header's fight picker opens the same tab in the other fight", async () => {
  await renderAppAt("/m11s/timeline/n-3");
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: /Fight: M11S/ }));
  // The pick opens the other fight, which waits for its data: React asks for an awaited act.
  await act(() => user.click(screen.getByRole("menuitem", { name: /TEST/ })));
  await waitFor(() => assert.equal(where(), "/test/timeline/n-0"));
});
