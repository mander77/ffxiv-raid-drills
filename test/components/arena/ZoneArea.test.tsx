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

test("a hole can be a rectangle, a polygon or a ring: each is blacked out of the mask in its own shape", () => {
  const { container } = render(
    <svg>
      <title>zone</title>
      <ZoneArea
        zone={{
          fn: () => true,
          label: [50, 50],
          show: [{ poly: square(0, 100) }],
          holes: [{ rect: [0, 0, 50, 100] }, { poly: square(60, 80) }, { poly: square(10, 90), hole: square(40, 60) }],
        }}
        look="correct"
      />
    </svg>,
  );
  const blacked = [...(container.querySelector("mask")?.children ?? [])].filter((el) => el.getAttribute("fill") === "black");
  assert.deepEqual(
    blacked.map((el) => el.tagName.toLowerCase()),
    ["rect", "polygon", "path"],
  );
  assert.equal(blacked[2].getAttribute("fill-rule"), "evenodd", "a ring's middle stays part of the area");
  assert.equal(container.querySelectorAll(".zone.correct.cut").length, 3, "each hole's edge is drawn");
});
