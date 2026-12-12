// QuestionCard: a question card: a timed card of Challenge's quick round, and a Learn card that
// previews a pick on its picture.
import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, assert, test, vi } from "vitest";
import { QuestionCard } from "../../../src/components/quiz/QuestionCard";
import type { FightData } from "../../../src/types";
import { TEST_FIGHT } from "../../fixtures/testFight";
import { render, stubMatchMedia } from "../../render";

const CARD = TEST_FIGHT.learnCards[0];
/** The test fight, with a preview of each answer on its card's picture. */
const PREVIEW_FIGHT: FightData = {
  ...TEST_FIGHT,
  pictures: {
    [CARD.id]: (role) => ({ overlays: [], options: CARD.build(role).options.map(() => ({ pieces: [] })) }),
  },
};

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

test("a timed card: when the time to read and decide runs out, you froze", () => {
  vi.useFakeTimers();
  const onTimeout = vi.fn();
  const onAnswer = vi.fn();
  render(<QuestionCard item={CARD} you="H1" decideSecs={4} onAnswer={onAnswer} onNext={() => {}} onTimeout={onTimeout} />);
  assert.ok(screen.getByText("Read"));
  assert.ok(screen.getByRole("progressbar", { name: "Time to read" }));
  // Reading takes at least 2 seconds; a card's text never takes a minute.
  act(() => {
    vi.advanceTimersByTime(60_000);
  });
  assert.equal(onTimeout.mock.calls.length, 1);
  assert.equal(onAnswer.mock.calls.length, 0);
  assert.ok(screen.getByText("Froze: the time ran out."));
  assert.ok(screen.getByRole("button", { name: "Next" }));
  // With no pick, only the correct answer stays.
  const left = within(screen.getByRole("group", { name: "Answers" })).getAllByRole("button");
  assert.equal(left.length, 1);
  assert.ok(within(left[0]).getByText("Correct answer."));
});

test("a timed card answered in time does not time out", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const onTimeout = vi.fn();
  render(<QuestionCard item={CARD} you="H1" decideSecs={4} onAnswer={() => {}} onNext={() => {}} onTimeout={onTimeout} />);
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  await user.click(within(screen.getByRole("group", { name: "Answers" })).getAllByRole("button")[0]);
  act(() => {
    vi.advanceTimersByTime(60_000);
  });
  assert.equal(onTimeout.mock.calls.length, 0);
});

test("on a phone, the answers come before the picture, so they are on the screen when the card opens", () => {
  stubMatchMedia();
  render(<QuestionCard item={CARD} you="H1" previewAnswers onAnswer={() => {}} onNext={() => {}} />, { fight: PREVIEW_FIGHT });
  const answers = screen.getByRole("group", { name: "Answers" });
  const picture = screen.getByRole("figure");
  assert.ok(answers.compareDocumentPosition(picture) & Node.DOCUMENT_POSITION_FOLLOWING);
});

test("on a phone, a pick that shows on the picture scrolls the picture into view", async () => {
  stubMatchMedia();
  const scrolled = vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(() => {});
  render(<QuestionCard item={CARD} you="H1" previewAnswers onAnswer={() => {}} onNext={() => {}} />, { fight: PREVIEW_FIGHT });
  await userEvent.click(within(screen.getByRole("group", { name: "Answers" })).getAllByRole("button")[0]);
  assert.deepEqual(
    scrolled.mock.contexts.map((el) => (el as Element).tagName),
    ["FIGURE"],
  );
});

test("after an incorrect pick, only the correct answer and your pick stay, with their numbers", async () => {
  render(<QuestionCard item={CARD} you="H1" onAnswer={() => {}} onNext={() => {}} />);
  const group = screen.getByRole("group", { name: "Answers" });
  const incorrect = CARD.build("H1").options.find((o) => !o.correct);
  assert.ok(incorrect);
  const pick = within(group)
    .getAllByRole("button")
    .find((b) => b.textContent?.includes(incorrect.text));
  assert.ok(pick);
  const before = pick.textContent;
  await userEvent.click(pick);
  const left = within(group).getAllByRole("button");
  assert.equal(left.length, 2);
  assert.ok(within(group).getByText("Correct answer."));
  // Your pick keeps its number, and gets its tag.
  assert.ok(left.some((b) => b.textContent === `${before}Your pick`));
});
