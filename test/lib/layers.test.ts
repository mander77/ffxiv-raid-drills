import { assert, test } from "vitest";
import { hitsFirst, isWeapon, LAYERS, pastEndsOf, pieceLayers } from "../../src/lib/layers";
import type { Overlay } from "../../src/types";

test("the layers run from the ground up, your own marks on top", () => {
  assert.equal(LAYERS[0], "ground");
  assert.equal(LAYERS.at(-1), "me");
  assert.equal(new Set(LAYERS).size, LAYERS.length);
});

test("isWeapon is true for the boss's three weapons only", () => {
  assert.isTrue(isWeapon({ t: "sword", x: 30, y: 30 }));
  assert.isTrue(isWeapon({ t: "axe", x: 30, y: 30 }));
  assert.isFalse(isWeapon({ t: "aoe", x: 50, y: 50, r: 10 }));
});

test("hitsFirst puts the attacks under the other pieces, each in its order", () => {
  const ring: Overlay = { t: "mark", x: 40, y: 40, label: "H1", jobType: "H" };
  const a: Overlay = { t: "aoe", x: 50, y: 50, r: 10 };
  const b: Overlay = { t: "aoe", x: 20, y: 20, r: 5 };
  assert.deepEqual(hitsFirst([ring, a, b]), [a, b, ring]);
});

test("pieceLayers sorts pieces into their layers", () => {
  const sword: Overlay = { t: "sword", x: 30, y: 30 };
  const aoe: Overlay = { t: "aoe", x: 50, y: 50, r: 10 };
  const tag: Overlay = { t: "tag", x: 20, y: 20, text: "SWORD" };
  const mark: Overlay = { t: "mark", x: 40, y: 40, label: "H1", jobType: "H" };
  const portal: Overlay = { t: "portal", x: -5, y: 20, vert: false };
  const tether: Overlay = { t: "tether", x: -5, y: 20, x2: 30, y2: 50 };
  assert.deepEqual(pieceLayers([sword, aoe, tag, mark, portal, tether]), {
    ground: [aoe],
    tethers: [tether],
    weapons: [sword],
    pushes: [],
    labels: [tag, portal],
    marks: [mark],
  });
});

test("pastEndsOf measures how far portals stand past the north or south wall", () => {
  assert.equal(pastEndsOf([{ t: "portal", x: 10, y: -12.5, vert: true }]), 12.5);
  assert.equal(pastEndsOf([{ t: "portal", x: 10, y: 112.5, vert: true }]), 12.5);
  // A side portal stands beside the platform, between its walls.
  assert.equal(pastEndsOf([{ t: "portal", x: -27.5, y: 12.5, vert: false }]), 0);
});
