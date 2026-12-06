import { assert, test } from "vitest";
import { Push } from "../../../../src/components/arena/marks/Push";
import { drawInSvg } from "../../../render";

test("a push is one arrow polygon that ends where the knockback lands", () => {
  const push = drawInSvg(<Push from={[50, 50]} to={[50, 20]} />).querySelector("polygon.push");
  assert.include(push?.getAttribute("points") ?? "", "50,20");
});
