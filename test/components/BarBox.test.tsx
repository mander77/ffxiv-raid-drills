import { render, screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { BarBox } from "../../src/components/BarBox";

test("a bar box holds what the bar says and its buttons, in one row", () => {
  render(
    <BarBox>
      <span>Mechanic 1 of 20</span>
      <button type="button">New Pattern</button>
    </BarBox>,
  );
  const box = screen.getByText("Mechanic 1 of 20").parentElement as HTMLElement;
  assert.equal(screen.getByRole("button", { name: "New Pattern" }).parentElement, box);
  assert.include(box.className, "flex");
});
