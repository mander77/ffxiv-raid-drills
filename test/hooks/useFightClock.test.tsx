// useFightClock: the fight clock, its frame loop, and play, pause and seek.
import { act, renderHook } from "@testing-library/react";
import { afterEach, assert, beforeEach, test, vi } from "vitest";
import { type FightClockOptions, useFightClock } from "../../src/hooks/useFightClock";
import { TEST_FIGHT } from "../fixtures/testFight";

const FIGHT = TEST_FIGHT.fullFight.build("H1", "K7Q2", {});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance"] });
});
afterEach(() => {
  vi.useRealTimers();
});

const clockOf = (options: Partial<FightClockOptions> = {}) =>
  renderHook((props: FightClockOptions) => useFightClock(props), {
    initialProps: { mode: "watch", fight: FIGHT, onDone: () => {}, ...options },
  });

test("opens paused at the start time, and stays there while paused", async () => {
  const { result } = clockOf({ startTime: 12 });
  await act(() => vi.advanceTimersByTimeAsync(500));
  assert.isTrue(result.current.view.paused);
  assert.equal(result.current.clockRef.current.time, 12);
});

test("plays on each frame, and a pause tells the moment", async () => {
  const onPause = vi.fn();
  const { result } = clockOf({ onPause });
  await act(() => vi.advanceTimersByTimeAsync(1000));
  const t = result.current.clockRef.current.time;
  assert.isAbove(t, 0.5, "the clock moved");
  act(() => result.current.togglePause());
  assert.isTrue(result.current.view.paused);
  assert.deepEqual(onPause.mock.calls.at(-1), [t]);
});

test("pauseAt pauses, then goes to the moment", () => {
  const { result } = clockOf();
  act(() => result.current.pauseAt(20));
  assert.isTrue(result.current.clockRef.current.paused);
  assert.equal(result.current.clockRef.current.time, 20);
});

test("restart goes back to the pull, paused or playing as it was", () => {
  const { result } = clockOf({ startTime: 30 });
  act(() => result.current.restart());
  assert.equal(result.current.clockRef.current.time, 0);
  assert.isTrue(result.current.clockRef.current.paused);
});

test("a new fight goes on at the same moment", () => {
  const { result, rerender } = clockOf({ startTime: 15 });
  const next = TEST_FIGHT.fullFight.build("M1", "K7Q2", {});
  rerender({ mode: "watch", fight: next, onDone: () => {} });
  assert.equal(result.current.clockRef.current.fight, next);
  assert.equal(result.current.clockRef.current.time, 15);
  assert.isTrue(result.current.clockRef.current.paused);
});

test("the run gives each answer of a frame, and ends once", async () => {
  const onAnswer = vi.fn();
  const onDone = vi.fn();
  const { result } = clockOf({ mode: "run", onAnswer, onDone });
  // No click: every step goes by too slow.
  for (let ms = 0; ms < 2_000_000 && onDone.mock.calls.length === 0; ms += 1000) {
    await act(() => vi.advanceTimersByTimeAsync(1000));
  }
  assert.equal(onDone.mock.calls.length, 1);
  assert.isAbove(onAnswer.mock.calls.length, 0);
  assert.isTrue(onAnswer.mock.calls.every(([a]) => a.kind === "slow"));
  assert.equal(onDone.mock.calls[0][0], result.current.clockRef.current);
});
