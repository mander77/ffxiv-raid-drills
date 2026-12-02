// Aim: a cone's arrow.
import { render } from "@testing-library/react";
import type { ReactNode } from "react";
import { assert, test } from "vitest";
import { Aim } from "../../../../src/components/arena/marks/Aim";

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
