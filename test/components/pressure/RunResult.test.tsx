// The run's result over the fight's arena.
import { render, screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { RunResult } from "../../../src/components/pressure/RunResult";

test("the run's result says correct, not there or too slow", () => {
  const { container, rerender } = render(<RunResult kind="correct" />);
  assert.equal(container.textContent, "✓ Correct");
  rerender(<RunResult kind="incorrect" />);
  assert.equal(container.textContent, "✗ Not there");
  rerender(<RunResult kind="slow" />);
  assert.equal(container.textContent, "✗ Too slow");
});

test("a screen reader skips it: the run's prompt above the arena reads the result once", () => {
  const { container } = render(<RunResult kind="correct" />);
  assert.equal((container.firstChild as HTMLElement).getAttribute("aria-hidden"), "true");
  assert.equal(screen.queryByRole("status"), null);
});
