// The run's result over the fight's arena.
import { render, screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { RunResult } from "../../../src/components/pressure/RunResult";

test("the run's result says correct, not there or too slow", () => {
  const { rerender } = render(<RunResult kind="correct" />);
  assert.equal(screen.getByRole("status").textContent, "✓ Correct");
  rerender(<RunResult kind="incorrect" />);
  assert.equal(screen.getByRole("status").textContent, "✗ Not there");
  rerender(<RunResult kind="slow" />);
  assert.equal(screen.getByRole("status").textContent, "✗ Too slow");
});
