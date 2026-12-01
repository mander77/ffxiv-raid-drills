import { render, screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { SoakMark } from "../../../../src/components/arena/marks/SoakMark";

const draw = (soak: number, tank?: boolean) =>
  render(
    <svg aria-label="arena">
      <title>arena</title>
      <SoakMark r={6} soak={soak} tank={tank} />
    </svg>,
  );

test("a tower shows one dot for each player who soaks it", () => {
  draw(2);
  assert.lengthOf(screen.getByLabelText("Soaked by 2").querySelectorAll("circle.player"), 2);
});

test("a tank tower shows a tank's T mark for each tank", () => {
  draw(1, true);
  const mark = screen.getByLabelText("Soaked by 1 tank");
  assert.lengthOf(mark.querySelectorAll(".mk.T"), 1);
  assert.ok(screen.getByText("T"));
});
