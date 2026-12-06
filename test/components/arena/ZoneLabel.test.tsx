// A zone's label sits beside its area, never on it, so even a small correct area stays in sight.

import { assert, test } from "vitest";
import { LiveArena } from "../../../src/components/arena/LiveArena";
import { Shape } from "../../../src/components/arena/Shape";
import { ZoneLabel } from "../../../src/components/arena/ZoneLabel";
import { M11S } from "../../../src/data/fights/m11s";
import { stepZone, zoneCorners } from "../../../src/lib/geometry";
import { buildPattern } from "../../../src/lib/practice";
import { practiceDrill } from "../../../src/lib/reference";
import type { Zone } from "../../../src/types";
import { render, staticMarkup } from "../../render";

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
  const drill = practiceDrill(M11S, "m-split-tower");
  for (const code of ["2222", "2345", "3K7Q"]) {
    const z = stepZone(buildPattern(drill, "H1", code).scene.steps[0], []);
    if (!z) throw new Error("no zone");
    const html = staticMarkup(<ZoneLabel zone={z} kind="go" boss={[50, 50]} />);
    assert.isFalse(overlap(labelBox(html), zoneBox(z)), `code ${code}`);
  }
});

test("a label keeps clear of the name tags on the arena", () => {
  const zone: Zone = { c: [20, 20], r: 3 };
  // A tag right above the area: the label goes below it instead.
  const tag = [12, 12, 28, 16];
  const html = staticMarkup(<ZoneLabel zone={zone} kind="go" avoid={[tag]} />);
  const box = labelBox(html);
  assert.isFalse(overlap(box, tag), "off the tag");
  assert.isFalse(overlap(box, zoneBox(zone)), "off the area");
});

test("Show Me draws the area's outline again over the players' marks, under your own", () => {
  const drill = practiceDrill(M11S, "m-split-tower");
  const { scene, quarterTurns } = buildPattern(drill, "H1", "2222");
  const { container } = render(<LiveArena scene={scene} quarterTurns={quarterTurns} results={[]} showLast={false} hint />);
  const layerOf = (el: Element | null) => el?.closest("[data-layer]")?.getAttribute("data-layer");
  assert.equal(layerOf(container.querySelector(".zone.pick:not(.edge)")), "zones", "the filled area under the marks");
  assert.equal(layerOf(container.querySelector(".zone.pick.edge")), "labels", "its outline over them");
});

test("a faint line attack is drawn lighter", () => {
  const html = staticMarkup(
    <svg role="img" aria-label="A faint line">
      <Shape overlay={{ t: "band", x: 0, y: 0, x2: 10, y2: 10, w: 4, faint: true }} />
    </svg>,
  );
  assert.include(html, 'class="aoeband faint"');
});

test("a zone label sits above its zone, or below it at the top edge, and inside the picture", () => {
  const above = staticMarkup(<ZoneLabel zone={{ c: [50, 50], r: 10 }} kind="correct" />);
  // 3 units above the circle's top (40): the middle is at 37, so the 4.2-high box starts at 34.9.
  assert.include(above, '<rect x="41.5" y="34.9"');
  assert.include(above, '<text x="50" y="37">Correct spot</text>');
  const below = staticMarkup(<ZoneLabel zone={{ c: [99, 1], r: 3 }} kind="go" />);
  assert.include(below, 'x="90"', "kept inside the picture on the right");
  assert.include(below, "Go here");
});

test("a zone label on the boss moves straight out of his ring", () => {
  // A small zone on the boss's south side: above it would be on him, so the label goes south.
  const svg = staticMarkup(<ZoneLabel zone={{ c: [50, 55], r: 3 }} kind="correct" boss={[50, 50]} />);
  const y = Number(svg.match(/<rect x="[\d.-]+" y="([\d.-]+)"/)?.[1]);
  assert.isAtLeast(y, 50 + 14.5, "the box's top is past his ring and its ticks");
  assert.include(svg, 'x="41.5"', "straight below him");
});
