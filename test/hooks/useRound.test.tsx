// useRound: the round on Learn or Practice, in the fight you are on, for your role.
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { assert, beforeEach, test } from "vitest";
import { useRound } from "../../src/hooks/useRound";
import { FightDataContext } from "../../src/lib/fightScope";
import { roundOf, useProgressStore } from "../../src/stores/progress";
import { TEST_FIGHT } from "../fixtures/testFight";
import { resetStores } from "../render";

const wrapper = ({ children }: { children: ReactNode }) => <FightDataContext value={TEST_FIGHT}>{children}</FightDataContext>;
const stored = (tab: "learn" | "practice") => roundOf(useProgressStore.getState(), TEST_FIGHT.id, tab);

beforeEach(() => resetStores("H1"));

test("it remembers the card open now, and the next one when the address changes", () => {
  const { rerender } = renderHook(({ id }) => useRound("learn", id), { wrapper, initialProps: { id: "a" as string | undefined } });
  assert.equal(stored("learn").current, "a");
  rerender({ id: "b" });
  assert.equal(stored("learn").current, "b");
  rerender({ id: undefined });
  assert.equal(stored("learn").current, "b", "no card open: the round keeps the last one");
  assert.isNull(stored("practice").current, "the other tab's round is its own");
});

test("record counts an answer for your role; finish and newRound end and restart the round", () => {
  const { result } = renderHook(() => useRound("practice", "m1"), { wrapper });
  act(() => {
    result.current.record("m1", true);
    result.current.record("m2", false);
  });
  assert.include(result.current.round, { role: "H1", done: 2, correct: 1 });
  act(() => result.current.finish());
  assert.isTrue(result.current.round.finished);
  act(() => result.current.newRound());
  assert.include(result.current.round, { done: 0, correct: 0, finished: false });
});
