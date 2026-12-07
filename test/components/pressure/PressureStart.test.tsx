// PressureStart: the start of Pressure, a quick round or the full fight.
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { assert, beforeEach, test, vi } from "vitest";
import { PressureStart } from "../../../src/components/pressure/PressureStart";
import { usePressureStore } from "../../../src/stores/pressure";

beforeEach(() => {
  usePressureStore.setState({ secs: 6, pauseAtMechanics: false });
});

test("each button starts its own round", async () => {
  const onQuick = vi.fn();
  const onRun = vi.fn();
  const onWatch = vi.fn();
  render(<PressureStart onQuick={onQuick} onRun={onRun} onWatch={onWatch} />);
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Start" }));
  await user.click(screen.getByRole("button", { name: "Start the Run" }));
  await user.click(screen.getByRole("button", { name: "Watch the Correct Moves" }));
  assert.deepEqual([onQuick.mock.calls.length, onRun.mock.calls.length, onWatch.mock.calls.length], [1, 1, 1]);
});

test("the seconds to decide and the pause at each mechanic are kept as your settings", async () => {
  render(<PressureStart onQuick={() => {}} onRun={() => {}} onWatch={() => {}} />);
  const user = userEvent.setup();
  await user.click(screen.getByRole("radio", { name: "8" }));
  await user.click(screen.getByRole("checkbox", { name: "Stop at each new mechanic, so I can look first" }));
  assert.equal(usePressureStore.getState().secs, 8);
  assert.isTrue(usePressureStore.getState().pauseAtMechanics);
});
