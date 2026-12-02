// Push: a knockback's arrow.
import { render } from "@testing-library/react";
import type { ReactNode } from "react";
import { assert, test } from "vitest";
import { Push } from "../../../../src/components/arena/marks/Push";

const draw = (piece: ReactNode): HTMLElement =>
  render(
    <svg aria-label="arena">
      <title>arena</title>
      {piece}
    </svg>,
  ).container;

test("a push is one arrow polygon that ends where the knockback lands", () => {
  const push = draw(<Push from={[50, 50]} to={[50, 20]} />).querySelector("polygon.push");
  assert.include(push?.getAttribute("points") ?? "", "50,20");
});
