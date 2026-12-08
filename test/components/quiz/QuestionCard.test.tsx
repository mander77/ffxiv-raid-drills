// QuestionCard: a question card; here, a timed card of Challenge's quick round.
import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, assert, test, vi } from "vitest";
import { QuestionCard } from "../../../src/components/quiz/QuestionCard";
import { TEST_FIGHT } from "../../fixtures/testFight";
import { render } from "../../render";

const CARD = TEST_FIGHT.learnCards[0];

afterEach(() => {
  vi.useRealTimers();
});

test("a timed card: when the time to read and decide runs out, you froze", () => {
  vi.useFakeTimers();
  const onTimeout = vi.fn();
  const onAnswer = vi.fn();
  render(<QuestionCard item={CARD} slot="H1" decideSecs={4} onAnswer={onAnswer} onNext={() => {}} onTimeout={onTimeout} />);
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
});

test("a timed card answered in time does not time out", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const onTimeout = vi.fn();
  render(<QuestionCard item={CARD} slot="H1" decideSecs={4} onAnswer={() => {}} onNext={() => {}} onTimeout={onTimeout} />);
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  await user.click(within(screen.getByRole("group", { name: "Answers" })).getAllByRole("button")[0]);
  act(() => {
    vi.advanceTimersByTime(60_000);
  });
  assert.equal(onTimeout.mock.calls.length, 0);
});
