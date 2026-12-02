// BossMark: the boss and his target ring.
import { render } from "@testing-library/react";
import { assert, test } from "vitest";
import { BossMark } from "../../../src/components/arena/BossMark";
import type { Boss } from "../../../src/types";

const draw = (boss: Boss): HTMLElement =>
  render(
    <svg aria-label="arena">
      <title>arena</title>
      <BossMark boss={boss} />
    </svg>,
  ).container;

test("with no facing, the ring is a plain circle, so it does not give his facing away", () => {
  const c = draw({ x: 50, y: 50, f: null });
  assert.ok(c.querySelector("circle.ring"));
  assert.isNull(c.querySelector(".face"));
});

test("with a facing, the ring turns to it and shows his front", () => {
  const c = draw({ x: 50, y: 50, f: 90 });
  assert.ok(c.querySelector("path.ring"));
  assert.ok(c.querySelector(".face"));
  assert.include(c.querySelector<SVGGElement>("g.turn")?.style.transform, "rotate(90deg)");
});
