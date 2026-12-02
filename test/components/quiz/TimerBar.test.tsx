// TimerBar: the timer of a timed card, time to read and then time to decide.
import { render, screen } from "@testing-library/react";
import { afterEach, assert, beforeEach, test, vi } from "vitest";
import { TimerBar } from "../../../src/components/quiz/TimerBar";

const TIMER = { readMs: 2000, decideMs: 4000 };

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

test("it starts with the time to read, and says once when the time to decide runs out", () => {
  const onTimeout = vi.fn();
  render(<TimerBar timer={TIMER} stopped={false} onTimeout={onTimeout} />);
  assert.ok(screen.getByRole("progressbar", { name: "Time to read" }));
  assert.ok(screen.getByText("Read"));
  vi.advanceTimersByTime(5999);
  assert.equal(onTimeout.mock.calls.length, 0);
  vi.advanceTimersByTime(1);
  assert.equal(onTimeout.mock.calls.length, 1);
});

test("a stopped bar never runs out", () => {
  const onTimeout = vi.fn();
  render(<TimerBar timer={TIMER} stopped onTimeout={onTimeout} />);
  vi.advanceTimersByTime(10_000);
  assert.equal(onTimeout.mock.calls.length, 0);
});
