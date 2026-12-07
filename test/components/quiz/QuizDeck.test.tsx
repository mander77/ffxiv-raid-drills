// QuizDeck: a tab of question cards, one at a time, with Back, Next and the chips.

import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { assert, beforeEach, test } from "vitest";
import { QuizDeck } from "../../../src/components/quiz/QuizDeck";
import { inFightOrder } from "../../../src/lib/practice";
import type { FightData, QuizItem } from "../../../src/types";
import { TEST_FIGHT } from "../../fixtures/testFight";
import { openRoute, resetStores, where } from "../../render";

/** The test fight's Learn card, and two more like it, each with its picture. */
const LEARN = TEST_FIGHT.learnCards[0];
const CARDS: QuizItem[] = [LEARN, { ...LEARN, id: "t-learn-2", order: 2 }, { ...LEARN, id: "t-learn-3", order: 3 }].sort(inFightOrder);
const FIGHT: FightData = {
  ...TEST_FIGHT,
  learnCards: CARDS,
  pictures: Object.fromEntries(CARDS.map((c) => [c.id, TEST_FIGHT.pictures[LEARN.id]])),
};
const CHIPS = [
  { name: "First", ids: [CARDS[0].id] },
  { name: "Last", ids: [CARDS[1].id, CARDS[2].id] },
];

beforeEach(() => {
  resetStores();
});

const open = (path: string) =>
  openRoute(
    path,
    {
      "/learn/:card?": <QuizDeck tab="learn" items={CARDS} chips={CHIPS} chipLabel="Go to a Mechanic" />,
    },
    FIGHT,
  );

test("with no card in the address it opens the first card", () => {
  open("/learn");
  assert.equal(where(), `/learn/${CARDS[0].id}`);
});

test("Next Card goes to the next card's address", async () => {
  open(`/learn/${CARDS[0].id}`);
  await userEvent.setup().click(screen.getByRole("button", { name: "Next Card" }));
  assert.equal(where(), `/learn/${CARDS[1].id}`);
});

test("a chip goes to the first card of its group", async () => {
  open(`/learn/${CARDS[0].id}`);
  await userEvent.setup().click(screen.getByRole("button", { name: "Last" }));
  assert.equal(where(), `/learn/${CARDS[1].id}`);
});

test("a tab with no cards says so, and does not break", () => {
  openRoute("/learn", { "/learn/:card?": <QuizDeck tab="learn" items={[]} chips={[]} chipLabel="Go to a Mechanic" /> });
  assert.ok(screen.getByText("Not yet available for this fight."));
  assert.equal(where(), "/learn");
});

/** The live regions on the page. The test's own address, an <output>, is not one. */
const regions = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>("[role=status], [aria-live], [role=alert]")];
/** The card's question: the heading in the prompt bar. */
const question = (): HTMLElement => within(regions()[0]).getByRole("heading", { level: 2 });

test("the first card the page opens on leaves the focus where it is", () => {
  open(`/learn/${CARDS[0].id}`);
  assert.notEqual(document.activeElement, question());
});

test("after an answer, Next puts the focus on the new card's question, not on the page", async () => {
  open(`/learn/${CARDS[0].id}`);
  const user = userEvent.setup();
  await user.click(within(screen.getByRole("group", { name: "Answers" })).getAllByRole("button")[0]);
  assert.equal(document.activeElement, screen.getByRole("button", { name: "Next" }), "Next takes the focus after the answer");
  await user.keyboard("{Enter}");
  assert.equal(where(), `/learn/${CARDS[1].id}`);
  assert.equal(document.activeElement, question());
});

test("Back, Next Card and a chip put the focus on the new card's question", async () => {
  open(`/learn/${CARDS[0].id}`);
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Next Card" }));
  assert.equal(document.activeElement, question());
  await user.click(screen.getByRole("button", { name: "Back a Card" }));
  assert.equal(where(), `/learn/${CARDS[0].id}`);
  assert.equal(document.activeElement, question());
  await user.click(screen.getByRole("button", { name: "Last" }));
  assert.equal(document.activeElement, question());
});

test("the card has one live region, the prompt bar's, before and after the answer", async () => {
  open(`/learn/${CARDS[0].id}`);
  const live = regions()[0];
  assert.deepEqual(regions(), [live]);
  await userEvent.setup().click(within(screen.getByRole("group", { name: "Answers" })).getAllByRole("button")[0]);
  assert.deepEqual(regions(), [live], "the result goes in the same region, and the rule is no alert");
  assert.match(live.textContent ?? "", /^(Correct\.|Not this one\.)/);
});
