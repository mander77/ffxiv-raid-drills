// The Timeline tab: which mechanic comes next, one card at a time.

import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import { assert, beforeEach, test } from "vitest";
import { LEARN_CARDS, TIMELINE_CARDS } from "../../src/data/fights/m11s/cards";
import { inFightOrder } from "../../src/lib/practice";
import { TimelinePage } from "../../src/pages/TimelinePage";
import { useProgressStore } from "../../src/stores/progress";
import { useSlotStore } from "../../src/stores/slot";
import { renderAt } from "../render";

const TIMELINE = [...TIMELINE_CARDS].sort(inFightOrder);

beforeEach(() => {
  useSlotStore.setState({ slot: "H1" });
  useProgressStore.getState().reset("m11s");
});
const open = (path: string) =>
  renderAt(
    path,
    <Routes>
      <Route path="/timeline/:card?" element={<TimelinePage />} />
    </Routes>,
  );
/** The answer buttons, in the order shown. */
const answers = (): HTMLElement[] => screen.getAllByRole("button").filter((b) => /^\d/.test(b.textContent ?? ""));
/** The correct answer's text for a card, for slot H1. */
const correctOf = (id: string): string =>
  LEARN_CARDS.concat(TIMELINE_CARDS)
    .find((x) => x.id === id)
    ?.build("H1")
    .options.find((o) => o.correct)?.t ?? "";

test("a Timeline card answers with one click and shows the coming rows", async () => {
  open(`/timeline/${TIMELINE[0].id}`);
  const user = userEvent.setup();
  assert.ok(screen.getByRole("list", { name: "Fight timeline" }));
  assert.ok(screen.getAllByText("? ? ?").length > 0, "the names hide until the answer");
  const correct = answers().find((b) => b.textContent?.includes(correctOf(TIMELINE[0].id)));
  if (!correct) throw new Error("no correct answer");
  await user.click(correct);
  assert.equal(screen.queryAllByText("? ? ?").length, 0, "the names show after the answer");
  assert.equal(useProgressStore.getState().rounds.m11s?.timeline.correct, 1);
});

test("a card just after a raidwide hit counts down from the hit, not from its row", () => {
  // Mammoth Meteor x2 (9:01) is in the Ecliptic Stampede row (8:54); Crown of Arcadia is at 9:39.
  open("/timeline/h-25");
  assert.ok(screen.getByText(/just after the Mammoth Meteor x2 \(9:01\)/));
  assert.ok(screen.getByText(/^9:01 of /));
  assert.ok(screen.getByText("in 38 s"));
});
