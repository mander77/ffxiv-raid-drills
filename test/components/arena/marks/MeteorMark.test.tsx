import { render, screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { MeteorMark } from "../../../../src/components/arena/marks/MeteorMark";

test("a meteor marker is a meteor with its flame, over the player", () => {
  render(
    <svg aria-label="arena">
      <title>arena</title>
      <MeteorMark x={30} y={40} />
    </svg>,
  );
  const mark = screen.getByLabelText("Meteor marker");
  assert.equal(mark.getAttribute("transform"), "translate(30 40)");
  assert.ok(mark.querySelector("polygon.flame"));
  assert.ok(mark.querySelector("circle"));
});
