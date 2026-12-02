import { screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { Tether } from "../../../src/components/arena/Tether";
import { TETHER_STRETCH } from "../../../src/data/fights/m11s/attacks";
import { render } from "../../render";

const draw = (to: [number, number], opts: { stretched?: boolean; fixed?: boolean } = {}) =>
  render(
    <svg aria-label="arena">
      <title>arena</title>
      <Tether portal={[10, 50]} to={to} {...opts} />
    </svg>,
  );

test("a short tether is not stretched, and says so", () => {
  draw([12, 50]);
  assert.ok(screen.getByLabelText("Tether, not stretched"));
});

test("a tether as long as the fight's stretch distance is stretched", () => {
  draw([10 + TETHER_STRETCH, 50]);
  assert.match(screen.getByLabelText("Tether, stretched").getAttribute("class") ?? "", /\bstretched\b/);
});

test("a fixed tether is never stretched, and is named only Tether", () => {
  draw([90, 50], { fixed: true });
  assert.ok(screen.getByLabelText("Tether"));
  assert.isNull(screen.queryByLabelText("Tether, stretched"));
});
