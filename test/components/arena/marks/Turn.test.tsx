// Turn: the boss turning.
import { render } from "@testing-library/react";
import type { ReactNode } from "react";
import { assert, test } from "vitest";
import { Turn } from "../../../../src/components/arena/marks/Turn";

const draw = (piece: ReactNode): HTMLElement =>
  render(
    <svg aria-label="arena">
      <title>arena</title>
      {piece}
    </svg>,
  ).container;

test("the boss's turn is an outlined arc with an arrowhead", () => {
  const turn = draw(<Turn at={[50, 50]} r={10} from={0} to={90} />).querySelector("g.turnarrow");
  assert.ok(turn?.querySelector("path.shaft"));
  assert.ok(turn?.querySelector("path.head"));
});
