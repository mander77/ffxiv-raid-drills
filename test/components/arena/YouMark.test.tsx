// YouMark: your own mark, in a white glow with a thin dark edge.
import { assert, test } from "vitest";
import { YouMark } from "../../../src/components/arena/YouMark";
import { MARK_HALF, YOU_EDGE, YOU_GLOW } from "../../../src/lib/drawSizes";
import type { Role } from "../../../src/types";
import { render } from "../../render";

const draw = (you: Role, x: number, y: number): Element | null =>
  render(
    <svg aria-label="arena">
      <title>arena</title>
      <YouMark you={you} x={x} y={y} />
    </svg>,
  ).container.querySelector("g.you");

test("draws your mark, named by your role, at your spot", () => {
  const you = draw("H1", 30, 70);
  assert.equal(you?.getAttribute("transform"), "translate(30 70)");
  assert.equal(you?.querySelector(".mk text")?.textContent, "H1");
});

test("the dark edge, then the glow, go round the square, under the mark", () => {
  const [edge, glow, mark] = [...(draw("MT", 0, 0)?.children ?? [])];
  assert.equal(edge?.getAttribute("class"), "youedge");
  assert.equal(glow?.getAttribute("class"), "youglow");
  assert.include(mark?.getAttribute("class"), "mk");
  for (const ring of [edge, glow]) assert.equal(ring?.getAttribute("width"), String(MARK_HALF * 2), "round the mark's own square");
  // Half of each stroke shows past the square: the glow, and past it the edge.
  assert.equal(Number(glow?.getAttribute("stroke-width")) / 2, YOU_GLOW);
  assert.closeTo(Number(edge?.getAttribute("stroke-width")) / 2, YOU_GLOW + YOU_EDGE, 1e-9);
});
