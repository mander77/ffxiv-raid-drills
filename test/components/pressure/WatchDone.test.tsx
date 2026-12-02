// WatchDone: the end screen of Watch the Correct Moves.
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { assert, test, vi } from "vitest";
import { WatchDone } from "../../../src/components/pressure/WatchDone";

test("after watching: run the same fight or watch again", async () => {
  const onRun = vi.fn();
  render(<WatchDone summary="Axe first." onRun={onRun} onWatch={() => {}} />);
  assert.ok(screen.getByText("Axe first."));
  await userEvent.setup().click(screen.getByRole("button", { name: "Run This Fight" }));
  assert.equal(onRun.mock.calls.length, 1);
});
