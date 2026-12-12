// A zone's label sits beside its area, never on it, so even a small correct area stays in sight.
// The rules run on the made-up test fight, and those a fight changes on every fight; M11S's own labels are in
// test/data/fights/m11s/arenaPictures.test.tsx.

import { assert, describe, test } from "vitest";
import { LiveArena } from "../../../src/components/arena/LiveArena";
import { Shape } from "../../../src/components/arena/Shape";
import { ZoneLabel } from "../../../src/components/arena/ZoneLabel";
import { zoneCenter, zoneCorners } from "../../../src/lib/geometry";
import { READY_ROLES } from "../../../src/lib/party";
import { buildPattern, drillsFor } from "../../../src/lib/practice";
import { stepZone } from "../../../src/lib/scoring";
import type { StepResult, Zone } from "../../../src/types";
import { CODES } from "../../codes";
import { ENGINE_FIGHTS } from "../../fights";
import { TEST_FIGHT } from "../../fixtures/testFight";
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

test("the label of every step's area sits beside it, not on it", () => {
  for (const drill of TEST_FIGHT.drills)
    for (const role of READY_ROLES) {
      const { scene } = buildPattern(drill, role, CODES[0]);
      // Each step answered in the middle of its zone, for a zone built from the answers before it.
      const results: StepResult[] = [];
      for (const [i, st] of scene.steps.entries()) {
        const z = stepZone(st, results);
        if (!z) throw new Error("no zone");
        results.push({ spot: zoneCenter(z), correct: true, zone: z, drop: null });
        const html = staticMarkup(<ZoneLabel zone={z} kind="go" boss={[scene.boss?.x ?? 50, scene.boss?.y ?? 50]} />);
        assert.isFalse(overlap(labelBox(html), zoneBox(z)), `${drill.id} ${role} step ${i + 1}`);
      }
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

describe.each(ENGINE_FIGHTS)("$id", (fight) => {
  test("Show Me draws the area's outline again over the players' marks, under your own", () => {
    // The first mechanic H1 plays, before the first click.
    const [drill] = drillsFor(fight.drills, "H1");
    const { scene, quarterTurns } = buildPattern(drill, "H1", CODES[0]);
    const { container } = render(<LiveArena scene={scene} quarterTurns={quarterTurns} results={[]} showLast={false} hint />, {
      fight,
    });
    const layerOf = (el: Element | null) => el?.closest("[data-layer]")?.getAttribute("data-layer");
    assert.equal(layerOf(container.querySelector(".zone.pick:not(.edge)")), "zones", "the filled area under the marks");
    assert.equal(layerOf(container.querySelector(".zone.pick.edge")), "labels", "its outline over them");
  });

  test("a zone label on the boss moves straight out of his ring", () => {
    // A small zone on the boss's south side: above it would be on him, so the label goes south.
    const svg = staticMarkup(<ZoneLabel zone={{ c: [50, 55], r: 3 }} kind="correct" boss={[50, 50]} />, fight);
    const y = Number(svg.match(/<rect x="[\d.-]+" y="([\d.-]+)"/)?.[1]);
    // His hitbox ring, and its flank ticks 2 units past it.
    assert.isAtLeast(y, 50 + fight.arena.hitbox + 2, "the box's top is past his ring and its ticks");
    assert.include(svg, 'x="41.5"', "straight below him");
  });
});
