// LineStackArrows: the arrows along a line stack.
import { render } from "@testing-library/react";
import type { ReactNode } from "react";
import { assert, test } from "vitest";
import { LineStackArrows } from "../../../../src/components/arena/marks/LineStackArrows";

const draw = (piece: ReactNode): HTMLElement =>
  render(
    <svg aria-label="arena">
      <title>arena</title>
      {piece}
    </svg>,
  ).container;

test("a line stack shows a pair of arrows for each stretch of its length", () => {
  const arrows = draw(<LineStackArrows from={[50, 50]} to={[50, 5]} w={6} />).querySelector("g.stackarrows");
  // 45 units long, a pair every 15: three pairs, one arrow on each side.
  assert.lengthOf(arrows?.querySelectorAll("line") ?? [], 6);
});
