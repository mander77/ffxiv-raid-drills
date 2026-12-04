import { render, screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { OrderMark } from "../../../../src/components/arena/marks/OrderMark";

test("an order number is a small badge with its number, at its spot", () => {
  render(
    <svg aria-label="arena">
      <title>arena</title>
      <OrderMark x={30} y={40} n={2} />
    </svg>,
  );
  const mark = screen.getByLabelText("Order 2");
  assert.equal(mark.getAttribute("transform"), "translate(30 40)");
  assert.equal(mark.querySelector("text")?.textContent, "2");
});

test("an order the picture does not know shows a question mark", () => {
  render(
    <svg aria-label="arena">
      <title>arena</title>
      <OrderMark x={30} y={40} n="?" />
    </svg>,
  );
  assert.equal(screen.getByLabelText("Order unknown").querySelector("text")?.textContent, "?");
});
