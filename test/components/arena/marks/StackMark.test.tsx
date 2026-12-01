import { render, screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { StackMark } from "../../../../src/components/arena/marks/StackMark";

test("a stack marker sits on the player, with four arrows and its hits", () => {
  render(
    <svg aria-label="arena">
      <title>arena</title>
      <StackMark x={30} y={40} n={3} />
    </svg>,
  );
  const mark = screen.getByLabelText("Stack marker");
  assert.equal(mark.getAttribute("transform"), "translate(30 40)");
  assert.lengthOf(mark.querySelectorAll("line"), 4);
  assert.ok(screen.getByText("3"));
});
