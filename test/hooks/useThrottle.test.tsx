// useThrottle: a function runs at most once every so many milliseconds, and the last one always runs.
import { render } from "@testing-library/react";
import { afterEach, assert, beforeEach, test, vi } from "vitest";
import { useThrottle } from "../../src/hooks/useThrottle";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

/** The throttle of the last Throttled drawn, for the test to call. */
let throttled: (fn: () => void) => void = () => {};

function Throttled() {
  throttled = useThrottle(250);
  return null;
}

test("the first call runs at once", () => {
  render(<Throttled />);
  const fn = vi.fn();
  throttled(fn);
  assert.equal(fn.mock.calls.length, 1);
});

test("calls in the wait run once, the newest, when the wait ends", () => {
  render(<Throttled />);
  const runs: string[] = [];
  throttled(() => runs.push("a"));
  throttled(() => runs.push("b"));
  vi.advanceTimersByTime(100);
  throttled(() => runs.push("c"));
  assert.deepEqual(runs, ["a"]);
  vi.advanceTimersByTime(150);
  assert.deepEqual(runs, ["a", "c"]);
  vi.advanceTimersByTime(1000);
  assert.deepEqual(runs, ["a", "c"]);
});

test("a call every 50 ms for 10 seconds runs at most 41 times, the last call last", () => {
  render(<Throttled />);
  let runs = 0;
  let last = -1;
  for (let i = 0; i < 200; i++) {
    throttled(() => {
      runs++;
      last = i;
    });
    vi.advanceTimersByTime(50);
  }
  vi.advanceTimersByTime(250);
  assert.isAtMost(runs, 41);
  assert.equal(last, 199);
});

test("a call after a quiet wait runs at once again", () => {
  render(<Throttled />);
  const fn = vi.fn();
  throttled(fn);
  vi.advanceTimersByTime(300);
  throttled(fn);
  assert.equal(fn.mock.calls.length, 2);
});

test("nothing runs after the component leaves the page", () => {
  const { unmount } = render(<Throttled />);
  const fn = vi.fn();
  throttled(() => {});
  throttled(fn);
  unmount();
  vi.advanceTimersByTime(500);
  assert.equal(fn.mock.calls.length, 0);
});
