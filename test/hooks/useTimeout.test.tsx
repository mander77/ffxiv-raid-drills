// useTimeout: a timer that belongs to a component.
import { render } from "@testing-library/react";
import { afterEach, assert, beforeEach, test, vi } from "vitest";
import { useTimeout } from "../../src/hooks/useTimeout";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

/** The timer of the last Timer drawn, for the test to call. */
let later: (fn: () => void, ms: number) => void = () => {};

function Timer() {
  later = useTimeout();
  return null;
}

test("a second call cancels the first, so the wait starts again", () => {
  render(<Timer />);
  const first = vi.fn();
  const second = vi.fn();
  later(first, 100);
  vi.advanceTimersByTime(60);
  later(second, 100);
  vi.advanceTimersByTime(60);
  assert.equal(first.mock.calls.length, 0);
  assert.equal(second.mock.calls.length, 0);
  vi.advanceTimersByTime(40);
  assert.equal(second.mock.calls.length, 1);
});

test("the timer stops when the component leaves the page", () => {
  const { unmount } = render(<Timer />);
  const fn = vi.fn();
  later(fn, 100);
  unmount();
  vi.advanceTimersByTime(200);
  assert.equal(fn.mock.calls.length, 0);
});
