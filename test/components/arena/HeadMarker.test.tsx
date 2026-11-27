// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, assert, test } from "vitest";
import { HeadMarker } from "../../../src/components/arena/HeadMarker";

afterEach(cleanup);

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

test("a meteor marker is a meteor over the player's head", () => {
  draw("meteor");
  const meteor = screen.getByLabelText("Meteor marker");
  assert.equal(meteor.getAttribute("transform"), "translate(30 40)");
  const ball = meteor.querySelector("circle");
  assert.isBelow(Number(ball?.getAttribute("cy")), -4, "above the player's mark");
});
