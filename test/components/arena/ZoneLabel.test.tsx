// @vitest-environment happy-dom
// A zone's label sits beside its area, never on it, so even a small correct area stays in sight.
import { cleanup, render } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, assert, test } from "vitest";
import { LiveArena } from "../../../src/components/arena/LiveArena";
import { Shape } from "../../../src/components/arena/Shape";
import { ZoneLabel } from "../../../src/components/arena/ZoneLabel";
import { DRILLS } from "../../../src/data/fights/m11s/drills";
import { stepZone, zoneCorners } from "../../../src/geometry";
import { buildPattern } from "../../../src/lib/practice";
import type { Zone } from "../../../src/types";

afterEach(cleanup);

/** The label's box, as [x0, y0, x1, y1]. */
function labelBox(html: string): number[] {
  const [x, y, w, h] = ["x", "y", "width", "height"].map((a) => Number(html.match(new RegExp(`<rect[^>]* ${a}="([\\d.-]+)"`))?.[1]));
  return [x, y, x + w, y + h];
}

/** Whether two boxes overlap. */
const overlap = (a: number[], b: number[]): boolean => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

/** The box around a zone. */
function zoneBox(z: Zone): number[] {
  const c = zoneCorners(z);
  return [
    Math.min(...c.map((p) => p[0])),
    Math.min(...c.map((p) => p[1])),
    Math.max(...c.map((p) => p[0])),
    Math.max(...c.map((p) => p[1])),
  ];
}

test("the label of a small area decided by a rule (a tower half) sits beside it, not on it", () => {
  const drill = DRILLS.find((d) => d.id === "m-split-tower");
  if (!drill) throw new Error("no m-split-tower");
  for (const code of ["2222", "2345", "3K7Q"]) {
    const z = stepZone(buildPattern(drill, "H1", code).scene.steps[0], []);
    if (!z) throw new Error("no zone");
    const html = renderToStaticMarkup(<ZoneLabel zone={z} kind="go" boss={[50, 50]} />);
    assert.isFalse(overlap(labelBox(html), zoneBox(z)), `code ${code}`);
  }
});

test("a label keeps clear of the name tags on the arena", () => {
  const zone: Zone = { c: [20, 20], r: 3 };
  // A tag right above the area: the label goes below it instead.
  const tag = [12, 12, 28, 16];
  const html = renderToStaticMarkup(<ZoneLabel zone={zone} kind="go" avoid={[tag]} />);
  const box = labelBox(html);
  assert.isFalse(overlap(box, tag), "off the tag");
  assert.isFalse(overlap(box, zoneBox(zone)), "off the area");
});

test("Show Me draws the area's outline again over the players' marks, under your own", () => {
  const drill = DRILLS.find((d) => d.id === "m-split-tower");
  if (!drill) throw new Error("no m-split-tower");
  const { scene, k } = buildPattern(drill, "H1", "2222");
  const { container } = render(<LiveArena scene={scene} k={k} results={[]} showLast={false} hint />);
  const layerOf = (el: Element | null) => el?.closest("[data-layer]")?.getAttribute("data-layer");
  assert.equal(layerOf(container.querySelector(".zone.pick:not(.edge)")), "zones", "the filled area under the marks");
  assert.equal(layerOf(container.querySelector(".zone.pick.edge")), "labels", "its outline over them");
});

test("a faint line attack is drawn lighter", () => {
  const html = renderToStaticMarkup(
    <svg role="img" aria-label="A faint line">
      <Shape overlay={{ t: "band", x: 0, y: 0, x2: 10, y2: 10, w: 4, faint: true }} />
    </svg>,
  );
  assert.include(html, 'class="aoeband faint"');
});
