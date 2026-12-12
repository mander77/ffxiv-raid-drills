// A tether from its portal to a player: red until it is stretched, at each split fight's own
// stretch distance (ENGINE_FIGHTS).
import { screen } from "@testing-library/react";
import { createRef } from "react";
import { assert, describe, test } from "vitest";
import { Tether, type TetherHandle } from "../../../src/components/arena/Tether";
import type { FightData } from "../../../src/types";
import { ENGINE_FIGHTS } from "../../fights";
import { TEST_FIGHT } from "../../fixtures/testFight";
import { render } from "../../render";

const draw = (to: [number, number], opts: { stretched?: boolean; fixed?: boolean } = {}, fight: FightData = TEST_FIGHT) =>
  render(
    <svg aria-label="arena">
      <title>arena</title>
      <Tether portal={[10, 50]} to={to} {...opts} />
    </svg>,
    { fight },
  );

test("a short tether is not stretched, and says so", () => {
  draw([12, 50]);
  assert.ok(screen.getByLabelText("Tether, not stretched"));
});

describe.each(ENGINE_FIGHTS.filter((f) => f.arena.split))("$id", (fight) => {
  test("a tether as long as the fight's stretch distance is stretched", () => {
    draw([10 + (fight.arena.split?.tetherStretch ?? Number.NaN), 50], {}, fight);
    assert.match(screen.getByLabelText("Tether, stretched").getAttribute("class") ?? "", /\bstretched\b/);
  });
});

test("a fixed tether is never stretched, and is named only Tether", () => {
  draw([90, 50], { fixed: true });
  assert.ok(screen.getByLabelText("Tether"));
  assert.isNull(screen.queryByLabelText("Tether, stretched"));
});

test("the fight clock moves its player end through its handle, outside React", () => {
  const handle = createRef<TetherHandle>();
  render(
    <svg aria-label="arena">
      <title>arena</title>
      <Tether ref={handle} portal={[10, 50]} to={[12, 50]} />
    </svg>,
  );
  handle.current?.setEnd([30.5, 40]);
  const lines = screen.getByLabelText("Tether, not stretched").querySelectorAll("line");
  assert.lengthOf(lines, 2, "its outline and its cord");
  for (const line of lines) {
    assert.equal(line.getAttribute("x1"), "10", "the portal end stays");
    assert.equal(line.getAttribute("x2"), "30.50");
    assert.equal(line.getAttribute("y2"), "40.00");
  }
});
