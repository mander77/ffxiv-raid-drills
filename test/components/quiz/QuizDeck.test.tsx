// QuizDeck: a tab of question cards, one at a time, with Back, Next and the chips.

import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { assert, beforeEach, test } from "vitest";
import { QuizDeck } from "../../../src/components/quiz/QuizDeck";
import { LEARN_CARDS } from "../../../src/data/fights/m11s/cards";
import { inFightOrder } from "../../../src/lib/practice";
import { openRoute, resetStores, where } from "../../render";

const CARDS = [...LEARN_CARDS].sort(inFightOrder).slice(0, 3);
const CHIPS = [
  { name: "First", ids: [CARDS[0].id] },
  { name: "Last", ids: [CARDS[1].id, CARDS[2].id] },
];

beforeEach(() => {
  resetStores();
});

const open = (path: string) =>
  openRoute(path, {
    "/learn/:card?": <QuizDeck tab="learn" items={CARDS} chips={CHIPS} chipLabel="Go to a Mechanic" />,
  });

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
