// The Timeline tab: which mechanic comes next, one card at a time, on the made-up test fight.
// M11S's own cards are in test/data/fights/m11s/pages.test.tsx.

import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { assert, beforeEach, test } from "vitest";
import { TimelinePage } from "../../src/pages/TimelinePage";
import { useProgressStore } from "../../src/stores/progress";
import { TEST_FIGHT } from "../fixtures/testFight";
import { openRoute, resetStores } from "../render";

const [CARD] = TEST_FIGHT.timelineCards;

beforeEach(() => {
  resetStores();
});
const open = (path: string) =>
  openRoute(path, {
    "/timeline/:card?": <TimelinePage />,
  });
/** The answer buttons, in the order shown. */
const answers = (): HTMLElement[] => screen.getAllByRole("button").filter((b) => /^\d/.test(b.textContent ?? ""));

test("a Timeline card answers with one click and shows the coming rows", async () => {
  open(`/timeline/${CARD.id}`);
  const user = userEvent.setup();
  assert.ok(screen.getByRole("list", { name: "Fight timeline" }));
  assert.ok(screen.getAllByText("? ? ?").length > 0, "the names hide until the answer");
  const correct = answers().find((b) => b.textContent?.includes("Test Stack"));
  if (!correct) throw new Error("no correct answer");
  await user.click(correct);
  assert.equal(screen.queryAllByText("? ? ?").length, 0, "the names show after the answer");
  assert.equal(useProgressStore.getState().rounds.test?.timeline.correct, 1);
});

test("the coming rows count down from the card's moment", () => {
  // The card is at 0:10; Test Raidwide is at 0:46, and the fight ends at 1:45.
  open(`/timeline/${CARD.id}`);
  assert.ok(screen.getByText(/^0:10 of 1:45/));
  assert.ok(screen.getByText("in 36 s"));
});
