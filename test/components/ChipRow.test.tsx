// ChipRow: a row of chips that scrolls sideways. How it fades its edges is the browser's CSS:
// e2e/layout.spec.ts.
import { render, screen, within } from "@testing-library/react";
import { assert, test } from "vitest";
import { ChipRow } from "../../src/components/ChipRow";

test("ChipRow is a group named by its label, with its chips", () => {
  render(
    <ChipRow label="Go to a Mechanic">
      <button type="button">A</button>
      <button type="button">B</button>
    </ChipRow>,
  );
  const row = screen.getByRole("group", { name: "Go to a Mechanic" });
  assert.deepEqual(
    within(row)
      .getAllByRole("button")
      .map((b) => b.textContent),
    ["A", "B"],
  );
});
