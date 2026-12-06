import { assert, test } from "vitest";
import { LineStackArrows } from "../../../../src/components/arena/marks/LineStackArrows";
import { drawInSvg } from "../../../render";

test("a line stack shows a pair of arrows for each stretch of its length", () => {
  const arrows = drawInSvg(<LineStackArrows from={[50, 50]} to={[50, 5]} w={6} />).querySelector("g.stackarrows");
  // 45 units long, a pair every 15: three pairs, one arrow on each side.
  assert.lengthOf(arrows?.querySelectorAll("line") ?? [], 6);
});
