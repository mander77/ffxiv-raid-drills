// The arrows on the arena: an aim, the boss's turn, a knockback's push and a line stack's arrows.
// They have no name of their own, so the tests look for the pieces they draw.
import { render } from "@testing-library/react";
import type { ReactNode } from "react";
import { assert, test } from "vitest";
import { Aim } from "../../../../src/components/arena/marks/Aim";
import { LineStackArrows } from "../../../../src/components/arena/marks/LineStackArrows";
import { Push } from "../../../../src/components/arena/marks/Push";
import { Turn } from "../../../../src/components/arena/marks/Turn";

const draw = (piece: ReactNode): HTMLElement =>
  render(
    <svg aria-label="arena">
      <title>arena</title>
      {piece}
    </svg>,
  ).container;

test("an aim is an outlined arrow: its halo, its shaft and its head", () => {
  const aim = draw(<Aim from={[50, 50]} to={[50, 20]} />).querySelector("g.aim");
  assert.ok(aim?.querySelector("path.halo"));
  assert.ok(aim?.querySelector("path.shaft"));
  assert.ok(aim?.querySelector("path.head"));
});

test("the boss's turn is an outlined arc with an arrowhead", () => {
  const turn = draw(<Turn at={[50, 50]} r={10} from={0} to={90} />).querySelector("g.turnarrow");
  assert.ok(turn?.querySelector("path.shaft"));
  assert.ok(turn?.querySelector("path.head"));
});

test("a push is one arrow polygon that ends where the knockback lands", () => {
  const push = draw(<Push from={[50, 50]} to={[50, 20]} />).querySelector("polygon.push");
  assert.include(push?.getAttribute("points") ?? "", "50,20");
});

test("a line stack shows a pair of arrows for each stretch of its length", () => {
  const arrows = draw(<LineStackArrows from={[50, 50]} to={[50, 5]} w={6} />).querySelector("g.stackarrows");
  // 45 units long, a pair every 15: three pairs, one arrow on each side.
  assert.lengthOf(arrows?.querySelectorAll("line") ?? [], 6);
});
