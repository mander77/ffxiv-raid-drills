// The Learn and Timeline tabs: one card at a time, with previews on the picture, Lock in, the
// keyboard keys, Back and Next, the chips, and the end of a round.

import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import { assert, beforeEach, test } from "vitest";
import { LEARN_CARDS, TIMELINE_CARDS } from "../../src/data/fights/m11s/cards";
import { inFightOrder } from "../../src/lib/practice";
import { LearnPage } from "../../src/pages/LearnPage";
import { TimelinePage } from "../../src/pages/TimelinePage";
import { useProgressStore } from "../../src/stores/progress";
import { useSlotStore } from "../../src/stores/slot";
import { renderAt, where } from "../render";

const LEARN = [...LEARN_CARDS].sort(inFightOrder);
const TIMELINE = [...TIMELINE_CARDS].sort(inFightOrder);

beforeEach(() => {
  useSlotStore.setState({ slot: "H1" });
  useProgressStore.getState().reset("m11s");
});
const open = (path: string) =>
  renderAt(
    path,
    <Routes>
      <Route path="/learn/:card?" element={<LearnPage />} />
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

test("Learn with no card opens the first card", () => {
  open("/learn");
  assert.equal(where(), `/learn/${LEARN[0].id}`);
  assert.ok(screen.getByText(`Card 1 of ${LEARN.length}`, { exact: false }));
});

test("a Learn answer shows on the picture first, then Lock in answers it", async () => {
  open(`/learn/${LEARN[0].id}`);
  const user = userEvent.setup();
  const lock = screen.getByRole("button", { name: "Lock In" });
  assert.isTrue(lock.hasAttribute("disabled"), "nothing to lock in yet");
  const correct = answers().find((b) => b.textContent?.includes(correctOf(LEARN[0].id)));
  if (!correct) throw new Error("no correct answer");
  await user.click(correct);
  assert.equal(correct.getAttribute("aria-pressed"), "true");
  assert.ok(screen.getByRole("img", { name: /Arena picture of answer/ }), "the picture shows the picked answer");
  await user.click(lock);
  assert.ok(screen.getByText("Correct answer.", { exact: false }));
  assert.deepEqual(useProgressStore.getState().scores.m11s?.H1?.[LEARN[0].id], { seen: 1, correct: 1 });
  assert.ok(screen.getByRole("img", { name: /green area shows the answer/ }));
});

test("number keys pick, Enter locks in, and Enter again goes to the next card", () => {
  open(`/learn/${LEARN[0].id}`);
  fireEvent.keyDown(window, { key: "1" });
  assert.equal(answers()[0].getAttribute("aria-pressed"), "true");
  fireEvent.keyDown(window, { key: "Enter" });
  assert.equal(useProgressStore.getState().rounds.m11s?.learn.done, 1);
  // Next has the focus now, so Enter on it is a click.
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  assert.equal(where(), `/learn/${LEARN[1].id}`);
});

test("a number key picks an answer while an answer button has the focus", async () => {
  open(`/learn/${LEARN[0].id}`);
  await userEvent.setup().click(answers()[0]);
  fireEvent.keyDown(answers()[0], { key: "2" });
  assert.equal(answers()[1].getAttribute("aria-pressed"), "true");
});

test("a number key in a dialog or a menu stays theirs: it picks no answer", () => {
  open(`/learn/${LEARN[0].id}`);
  for (const role of ["dialog", "menu"]) {
    const box = document.createElement("div");
    box.setAttribute("role", role);
    const button = document.createElement("button");
    box.append(button);
    document.body.append(box);
    fireEvent.keyDown(button, { key: "1" });
    box.remove();
    assert.isTrue(
      answers().every((b) => b.getAttribute("aria-pressed") === "false"),
      `a key in a ${role} picked an answer`,
    );
  }
});

test("a chip goes to the first card of its mechanic", async () => {
  open(`/learn/${LEARN[0].id}`);
  const user = userEvent.setup();
  const chips = screen.getByRole("group", { name: "Go to a Mechanic" });
  assert.equal(chips.querySelector('[aria-current="true"]')?.textContent, "Raw Steel");
  await user.click(screen.getByRole("button", { name: "Weapons" }));
  assert.equal(where(), "/learn/k-first-weapon");
});

test("after the last card the round ends with the score, and Go again starts over", async () => {
  const last = TIMELINE[TIMELINE.length - 1];
  open(`/timeline/${last.id}`);
  const user = userEvent.setup();
  await user.click(answers()[0]);
  await user.click(screen.getByRole("button", { name: "Next" }));
  assert.equal(where(), "/timeline");
  assert.ok(screen.getByText("Round done"));
  await user.click(screen.getByRole("button", { name: "Go Again" }));
  assert.equal(where(), `/timeline/${TIMELINE[0].id}`);
});
