import { screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { TakenTether } from "../../../src/components/arena/TakenTether";
import type { TakeTether } from "../../../src/types";
import { render } from "../../render";

const LINE: TakeTether = { portal: { t: "portal", x: 2.6, y: 50, vert: false }, rock: [60, 40], by: "MT", onLineWithin: 3 };

const draw = (to: [number, number], other = false) =>
  render(
    <svg aria-label="arena">
      <title>arena</title>
      <TakenTether tether={LINE} to={to} other={other} />
    </svg>,
  );

test("a taken tether runs from its portal to where it ends, never stretched, with its portal", () => {
  const { container } = draw([30, 45]);
  const cord = screen.getByLabelText("Tether").querySelector("line.cord");
  assert.deepEqual(
    ["x1", "y1", "x2", "y2"].map((a) => Number(cord?.getAttribute(a))),
    [2.6, 50, 30, 45],
  );
  assert.isNull(screen.queryByLabelText("Tether, stretched"));
  assert.lengthOf(container.querySelectorAll(".portal"), 1, "its portal is drawn with it");
});

test("another player's taken tether is drawn lighter", () => {
  draw([60, 40], true);
  assert.match(screen.getByLabelText("Tether").getAttribute("class") ?? "", /\bother\b/);
});
