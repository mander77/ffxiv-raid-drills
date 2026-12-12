// The fight clock's frames: the parts that move, and when a still clock must draw again.
import { act, render } from "@testing-library/react";
import { useState } from "react";
import { assert, test } from "vitest";
import { FightFrameContext, FightFrames, useFightFrame } from "../../src/hooks/useFightFrame";
import { type FightState, newFightState } from "../../src/lib/fight";
import { TEST_FIGHT } from "../fixtures/testFight";

const state = (): FightState => newFightState("watch", TEST_FIGHT.fullFight.build("H1", "K7Q2", {}), { paused: true });

test("a frame runs every part, and leaves nothing more to draw", () => {
  const frames = new FightFrames();
  const seen: number[] = [];
  frames.add((s) => seen.push(s.time));
  assert.isTrue(frames.dirty, "a new part needs a frame");
  const s = state();
  frames.run(s);
  assert.deepEqual(seen, [0]);
  assert.isFalse(frames.dirty);
  frames.invalidate();
  assert.isTrue(frames.dirty);
});

test("a part that stopped no longer runs", () => {
  const frames = new FightFrames();
  let runs = 0;
  const stop = frames.add(() => runs++);
  stop();
  frames.run(state());
  assert.equal(runs, 0);
});

interface PartProps {
  onDraw: () => void;
}

function Part({ onDraw }: PartProps) {
  const [n, setN] = useState(0);
  useFightFrame(() => {});
  onDraw();
  return (
    <button type="button" onClick={() => setN(n + 1)}>
      {n}
    </button>
  );
}

test("each time a part draws, the still clock gets a frame, so its new elements move to their place", () => {
  const frames = new FightFrames();
  let draws = 0;
  const { getByRole } = render(
    <FightFrameContext value={frames}>
      <Part onDraw={() => draws++} />
    </FightFrameContext>,
  );
  frames.run(state());
  assert.isFalse(frames.dirty);
  act(() => getByRole("button").click());
  assert.isAbove(draws, 1);
  assert.isTrue(frames.dirty);
});
