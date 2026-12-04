import { screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { HeadMarker } from "../../../src/components/arena/HeadMarker";
import { render } from "../../render";

const draw = (marker?: "stack" | "spread" | "meteor") =>
  render(
    <svg aria-label="arena">
      <title>arena</title>
      <HeadMarker marker={marker} x={30} y={40} n={2} />
    </svg>,
  ).container;

test("a head marker is a stack marker unless it says otherwise, with its hits", () => {
  const svg = draw();
  assert.ok(screen.getByLabelText("Stack marker"));
  assert.ok(screen.getByText("2"), "the stack's hits");
  assert.isNull(svg.querySelector(".meteormk"));
});

test("a spread marker is a target circle on the player", () => {
  const svg = draw("spread");
  assert.equal(svg.querySelector("circle.target")?.getAttribute("cx"), "30");
  assert.isNull(screen.queryByLabelText("Stack marker"));
});

/** Half a player mark's width, in arena units: the mark is 4.8 across. */
const MARK_HALF = 2.4;

test("a meteor marker is a small meteor on the top right corner of the player's mark", () => {
  draw("meteor");
  const meteor = screen.getByLabelText("Meteor marker");
  assert.equal(meteor.getAttribute("transform"), "translate(30 40)");
  const ball = meteor.querySelector("circle");
  const [cx, cy, r] = ["cx", "cy", "r"].map((a) => Number(ball?.getAttribute(a)));
  // The meteor covers the corner, so it reads as part of the mark.
  assert.isAtMost(Math.hypot(cx - MARK_HALF, cy + MARK_HALF), r, "on the mark's top right corner");
  assert.isBelow(r, MARK_HALF, "smaller than the mark");
});
