import { render } from "@testing-library/react";
import { assert, test } from "vitest";
import { ZoneArea } from "../../../src/components/arena/ZoneArea";
import type { Point, ZoneShape } from "../../../src/types";

/** Draw one zone's area in an svg and return what it drew. */
function draw(zone: ZoneShape): Element {
  const { container } = render(
    <svg>
      <title>zone</title>
      <ZoneArea zone={zone} look="correct" />
    </svg>,
  );
  const el = container.querySelector(".zone");
  if (!el) throw new Error("no area drawn");
  return el;
}

const square = (lo: number, hi: number): Point[] => [
  [lo, lo],
  [hi, lo],
  [hi, hi],
  [lo, hi],
];

test("a polygon draws as a polygon", () => {
  assert.equal(draw({ poly: square(10, 90) }).tagName.toLowerCase(), "polygon");
});

test("a ring draws its outer edge and its hole as one even-odd path, with no line between them", () => {
  const el = draw({ poly: square(10, 90), hole: square(40, 60) });
  assert.equal(el.tagName.toLowerCase(), "path");
  assert.equal(el.getAttribute("fill-rule"), "evenodd");
  assert.equal(el.getAttribute("d"), "M10,10L90,10L90,90L10,90Z M40,40L60,40L60,60L40,60Z");
});

test("a zone with holes draws its area with the holes masked out, and each hole's edge where it cuts the area", () => {
  const { container } = render(
    <svg>
      <title>zone</title>
      <ZoneArea zone={{ fn: () => true, label: [50, 50], show: [{ c: [50, 50], r: 20 }], holes: [{ c: [50, 35], r: 10 }] }} look="pick" />
    </svg>,
  );
  const area = container.querySelector(".zone.pick:not(.cut)");
  const mask = container.querySelector("mask");
  // The area sits in a group masked by the mask, which blacks out the hole.
  assert.equal(area?.closest("g")?.getAttribute("mask"), `url(#${mask?.id})`);
  assert.equal(mask?.querySelector("circle")?.getAttribute("fill"), "black");
  // The hole's edge: no fill, clipped to the area.
  const cut = container.querySelector(".zone.pick.cut");
  assert.equal(cut?.getAttribute("cy"), "35");
  assert.match(cut?.closest("g")?.getAttribute("clip-path") ?? "", /^url\(#.+-area\)$/);
});
