// The Learn tab: one card at a time, its mechanic cards and its timeline cards, with previews on
// the picture, Lock In, the keyboard keys, Back and Next, the chips, and the end of a round. They run on the made-up test
// fight; going Next through M11S's many cards and its chips is in
// test/data/fights/m11s/pages.test.tsx.

import { fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { assert, beforeEach, test } from "vitest";
import { learnDeck } from "../../src/lib/learnDeck";
import { LearnPage } from "../../src/pages/LearnPage";
import { useProgressStore } from "../../src/stores/progress";
import type { FightData } from "../../src/types";
import { TEST_FIGHT } from "../fixtures/testFight";
import { openRoute, resetStores, where } from "../render";

const [LEARN] = TEST_FIGHT.learnCards;
const [TIMELINE] = TEST_FIGHT.timelineCards;
/** The test fight, with a preview on its Learn picture for each answer: Learn shows an answer on
    the picture, before Lock In, only when the picture has one. */
const WITH_PREVIEWS: FightData = {
  ...TEST_FIGHT,
  pictures: {
    ...TEST_FIGHT.pictures,
    [LEARN.id]: (role) => {
      const fig = TEST_FIGHT.pictures[LEARN.id]?.(role);
      if (!fig) throw new Error("no test picture");
      return { ...fig, options: [{ pieces: [] }, { pieces: [] }] };
    },
  },
};

beforeEach(() => {
  resetStores();
});
const open = (path: string) =>
  openRoute(
    path,
    {
      "/learn/:card?": <LearnPage />,
    },
    WITH_PREVIEWS,
  );
/** The answer buttons, in the order shown. */
const answers = (): HTMLElement[] => screen.getAllByRole("button").filter((b) => /^\d/.test(b.textContent ?? ""));

/** Learn's cards, the mechanic and the timeline cards together, in deck order. */
const DECK = learnDeck(TEST_FIGHT).cards;

test("Learn with no card opens the first card, of a deck with the timeline cards in it", () => {
  open("/learn");
  assert.equal(where(), `/learn/${DECK[0].id}`);
  assert.ok(screen.getByText(`Card 1 of ${TEST_FIGHT.learnCards.length + TEST_FIGHT.timelineCards.length}`, { exact: false }));
});

test("a timeline card asks for Lock In too, with no picture to show the pick on", async () => {
  open(`/learn/${TIMELINE.id}`);
  const user = userEvent.setup();
  const lock = screen.getByRole("button", { name: "Lock In" });
  await user.click(answers()[0]);
  assert.equal(answers()[0].getAttribute("aria-pressed"), "true");
  assert.equal(useProgressStore.getState().rounds.test?.learn.done ?? 0, 0, "a pick is not an answer yet");
  assert.ok(screen.getAllByText("Pick an answer, then Lock In.", { exact: false }).length > 0);
  await user.click(lock);
  assert.equal(useProgressStore.getState().rounds.test?.learn.done, 1);
});

test("a Learn answer shows on the picture first, then Lock in answers it", async () => {
  open(`/learn/${LEARN.id}`);
  const user = userEvent.setup();
  const lock = screen.getByRole("button", { name: "Lock In" });
  assert.isTrue(lock.hasAttribute("disabled"), "nothing to lock in yet");
  const correct = answers().find((b) => b.textContent?.includes("South."));
  if (!correct) throw new Error("no correct answer");
  await user.click(correct);
  assert.equal(correct.getAttribute("aria-pressed"), "true");
  assert.ok(screen.getByRole("img", { name: /Arena picture of answer/ }), "the picture shows the picked answer");
  await user.click(lock);
  assert.ok(screen.getByText("Correct answer.", { exact: false }));
  assert.deepEqual(useProgressStore.getState().scores.test?.H1?.[LEARN.id], { seen: 1, correct: 1 });
  assert.ok(screen.getByRole("img", { name: /green area shows the answer/ }));
});

test("number keys pick, and Enter locks in", () => {
  open(`/learn/${LEARN.id}`);
  fireEvent.keyDown(window, { key: "1" });
  assert.equal(answers()[0].getAttribute("aria-pressed"), "true");
  fireEvent.keyDown(window, { key: "Enter" });
  assert.equal(useProgressStore.getState().rounds.test?.learn.done, 1);
  assert.ok(screen.getByRole("button", { name: "Next" }));
});

test("a number key picks an answer while an answer button has the focus", async () => {
  open(`/learn/${LEARN.id}`);
  await userEvent.setup().click(answers()[0]);
  fireEvent.keyDown(answers()[0], { key: "2" });
  assert.equal(answers()[1].getAttribute("aria-pressed"), "true");
});

test("a number key in a dialog or a menu stays theirs: it picks no answer", () => {
  open(`/learn/${LEARN.id}`);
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

test("the chip of the card's mechanic is the current one, and a chip goes to its first card", async () => {
  open(`/learn/${LEARN.id}`);
  const chips = screen.getByRole("group", { name: "Go to a Mechanic" });
  const current = within(chips).getByRole("button", { current: true });
  assert.equal(current.textContent, "Test");
  await userEvent.setup().click(current);
  assert.equal(where(), `/learn/${DECK[0].id}`);
});

test("after the last card the round ends with the score, and Go again starts over", async () => {
  const last = DECK[DECK.length - 1];
  open(`/learn/${last.id}`);
  const user = userEvent.setup();
  await user.click(answers()[0]);
  await user.click(screen.getByRole("button", { name: "Lock In" }));
  await user.click(screen.getByRole("button", { name: "Next" }));
  assert.equal(where(), "/learn");
  assert.ok(screen.getByText("Round done"));
  await user.click(screen.getByRole("button", { name: "Go Again" }));
  assert.equal(where(), `/learn/${DECK[0].id}`);
});
