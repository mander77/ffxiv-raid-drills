// ChallengeStart: the start of Challenge, a quick round or the run.
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { assert, beforeEach, test, vi } from "vitest";
import { ChallengeStart } from "../../../src/components/fight/ChallengeStart";
import { useSettingsStore } from "../../../src/stores/settings";

beforeEach(() => {
  useSettingsStore.setState({ secs: 6, pauseAtMechanics: false });
});

test("each button starts its own round", async () => {
  const onQuick = vi.fn();
  const onRun = vi.fn();
  render(<ChallengeStart onQuick={onQuick} onRun={onRun} />);
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Start the Quick Round" }));
  await user.click(screen.getByRole("button", { name: "Start the Run" }));
  assert.deepEqual([onQuick.mock.calls.length, onRun.mock.calls.length], [1, 1]);
});

test("the seconds to decide and the pause at each mechanic are kept as your settings", async () => {
  render(<ChallengeStart onQuick={() => {}} onRun={() => {}} />);
  const user = userEvent.setup();
  await user.click(screen.getByRole("radio", { name: "8" }));
  await user.click(screen.getByRole("checkbox", { name: "Stop at each new mechanic, so I can look first" }));
  assert.equal(useSettingsStore.getState().secs, 8);
  assert.isTrue(useSettingsStore.getState().pauseAtMechanics);
});
