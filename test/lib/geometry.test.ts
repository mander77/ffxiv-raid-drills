import { assert, test } from "vitest";
import { angOf, attackBox, attackHits, dist, inZone, isPoint, leftOf, polar, rot, rotZone, takeTetherEnd } from "../../src/lib/geometry";
import type { Overlay, TakeTether } from "../../src/types";

test("rot turns a point a quarter turn clockwise about the arena center", () => {
  assert.deepEqual(rot([50, 10], 1), [90, 50]);
  assert.deepEqual(rot([50, 10], 2), [50, 90]);
  assert.deepEqual(rot([50, 10], 4), [50, 10]);
});

test("rotZone keeps rectangles as min/max corners", () => {
  assert.deepEqual(rotZone({ rect: [0, 8, 26, 48] }, 1), { rect: [52, 0, 92, 26] });
});

test("angOf measures degrees clockwise from north", () => {
  assert.equal(angOf([0, -1]), 0);
  assert.equal(angOf([1, 0]), 90);
  assert.equal(angOf([0, 1]), 180);
  assert.equal(angOf([-1, 0]), 270);
});

test("leftOf gives the left-hand side of a facing", () => {
  assert.deepEqual(leftOf([1, 0]), [0, -1]);
});

test("inZone handles circles, rectangles and rule zones", () => {
  assert.ok(inZone([52, 50], { c: [50, 50], r: 3 }));
  assert.notOk(inZone([54, 50], { c: [50, 50], r: 3 }));
  assert.ok(inZone([10, 20], { rect: [0, 0, 25, 25] }));
  assert.ok(inZone([1, 1], { fn: (p) => p[0] < 5, label: [1, 1], show: [] }));
});

test("polar finds the point at an angle clockwise from north, and dist measures between points", () => {
  const close = (p: readonly number[], q: readonly number[]): void => {
    assert.closeTo(p[0], q[0], 1e-9);
    assert.closeTo(p[1], q[1], 1e-9);
  };
  close(polar(0, 10), [50, 40]);
  close(polar(90, 10), [60, 50]);
  close(polar(180, 5, [20, 20]), [20, 25]);
  assert.equal(dist([0, 0], [3, 4]), 5);
});

test("takeTetherEnd: a taken tether ends at its player on its line, else at its rock", () => {
  const t: TakeTether = { portal: { t: "portal", x: 0, y: 50, vert: false }, rock: [40, 50], by: "MT", onLineWithin: 3 };
  assert.deepEqual(takeTetherEnd(t, undefined), [40, 50], "nobody there: at the rock");
  assert.deepEqual(takeTetherEnd(t, [20, 52]), [20, 52], "on the line: at the player");
  assert.deepEqual(takeTetherEnd(t, [20, 54]), [40, 50], "too far to the side: at the rock");
  assert.deepEqual(takeTetherEnd(t, [45, 50]), [40, 50], "past the rock: at the rock");
});

test("rotZone turns a rule zone: its label, shapes and holes, and its rule", () => {
  const z = rotZone({ fn: (p) => p[1] < 50, label: [50, 25], show: [{ rect: [0, 0, 100, 50] }], holes: [{ c: [50, 10], r: 5 }] }, 1);
  if (!("fn" in z)) throw new Error("a rule zone");
  assert.deepEqual(z.label, [75, 50]);
  assert.deepEqual(z.show, [{ rect: [50, 0, 100, 100] }]);
  assert.deepEqual(z.holes, [{ c: [90, 50], r: 5 }]);
  assert.isTrue(inZone([80, 50], z), "north turned to east");
  assert.isFalse(inZone([20, 50], z));
});

test('isPoint: a party spot that is a point, not "you" and not left out', () => {
  assert.isTrue(isPoint([10, 20]));
  assert.isFalse(isPoint("you"));
  assert.isFalse(isPoint(undefined));
});

test("attackBox: every point an attack hits is inside its box, of every shape; a raidwide has none", () => {
  const attacks: Overlay[] = [
    { t: "aoe", x: 30, y: 40, r: 12 },
    { t: "puddle", x: 70, y: 20, r: 6 },
    { t: "donut", x: 50, y: 50, r1: 10, r2: 25 },
    { t: "lineaoe", x: 10, y: 10, x2: 80, y2: 60 },
    { t: "band", x: 90, y: 20, x2: 20, y2: 85, w: 12 },
    { t: "poly", pts: [polar(0, 0, [50, 50]), polar(20, 40, [50, 50]), polar(70, 40, [50, 50])] },
    { t: "lane", rect: [20, 30, 45, 90] },
  ];
  for (const o of attacks) {
    const box = attackBox(o);
    assert.isNotNull(box, o.t);
    if (!box) continue;
    for (let x = 0; x <= 100; x += 0.5)
      for (let y = 0; y <= 100; y += 0.5)
        if (attackHits(o, [x, y]))
          assert.isTrue(x >= box[0] && x <= box[2] && y >= box[1] && y <= box[3], `${o.t} hits (${x}, ${y}) out of its box`);
  }
  assert.isNull(attackBox({ t: "raidwide" }));
});

test("attackHits: a line hits inside its rectangle, with square ends and its edge outside", () => {
  const band = { t: "band", x: 50, y: 90, x2: 50, y2: 10, w: 10 } as const;
  assert.isTrue(attackHits(band, [50, 50]), "on the line");
  assert.isTrue(attackHits(band, [54, 50]), "inside its width");
  assert.isFalse(attackHits(band, [55, 50]), "on its edge");
  assert.isFalse(attackHits(band, [50, 95]), "behind its start");
  assert.isFalse(attackHits(band, [50, 5]), "past its end");
});
