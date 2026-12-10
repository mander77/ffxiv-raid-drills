// RunOverlay: the run's result, Resume and Go over the arena.
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { assert, test, vi } from "vitest";
import { RunOverlay } from "../../../src/components/fight/RunOverlay";
import { newFightState, viewOf } from "../../../src/lib/fight";
import { TEST_FIGHT } from "../../fixtures/testFight";
import { renderOnClock } from "../../render";

const FIGHT = TEST_FIGHT.fullFight.build("H1", "K7Q2", {});

/** The view of a new run, changed as a test needs. */
const viewWith = (change: Partial<ReturnType<typeof viewOf>>) => ({ ...viewOf(newFightState("run", FIGHT)), ...change });

test("paused, Resume covers the arena and plays on", async () => {
  const onPlay = vi.fn();
  renderOnClock(<RunOverlay view={viewWith({ paused: true })} fight={FIGHT} result={null} onPlay={onPlay} />);
  await userEvent.setup().click(screen.getByRole("button", { name: "Resume" }));
  assert.equal(onPlay.mock.calls.length, 1);
});

test("a stop at a new mechanic names it, and Go plays on", async () => {
  const onPlay = vi.fn();
  renderOnClock(<RunOverlay view={viewWith({ paused: true, waitingForGo: true, si: 0 })} fight={FIGHT} result={null} onPlay={onPlay} />);
  assert.ok(screen.getByText(FIGHT.segs[0].title));
  assert.isNull(screen.queryByRole("button", { name: "Resume" }));
  await userEvent.setup().click(screen.getByRole("button", { name: "Go" }));
  assert.equal(onPlay.mock.calls.length, 1);
});

test("a result shows only with the mechanic it came in", () => {
  const result = { n: 1, si: 0, kind: "correct" as const };
  renderOnClock(<RunOverlay view={viewWith({ si: 0 })} fight={FIGHT} result={result} onPlay={() => {}} />);
  assert.ok(screen.getByText("✓ Correct"));
});

test("a result of another mechanic does not show", () => {
  const result = { n: 1, si: 0, kind: "correct" as const };
  renderOnClock(<RunOverlay view={viewWith({ si: -1 })} fight={FIGHT} result={result} onPlay={() => {}} />);
  assert.isNull(screen.queryByText("✓ Correct"));
});
