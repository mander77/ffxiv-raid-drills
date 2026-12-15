import { assert, test } from "vitest";
import { attackHits, dist, inPoly, inZone } from "../../../src/lib/geometry";
import { areaAround, checked, drawn, floorBut, missedBy, radiusOf } from "../../../src/lib/mechanics/part";
import type { Overlay, Point } from "../../../src/types";
import { ABILITY, ATTACK } from "../../fixtures/testFight/library";
import { drawnMatchesRule } from "../../zones";

const MID: Point = [50, 50];

test("a circle ability gives its radius in arena units; another shape, or none, is refused by name", () => {
  assert.equal(radiusOf(ATTACK, ABILITY.stack, "stack"), 10, "4 yalms on a 20 yalm arena");
  assert.throws(() => radiusOf(ATTACK, ABILITY.cleave, "stack"), "stack: the ability is a cone, not a circle");
  assert.throws(() => radiusOf(ATTACK, ABILITY.cast, "towers"), "towers: the ability is a single-target, not a circle");
});

test("an ability draws as its attack; one with no shape is refused", () => {
  assert.deepEqual(drawn(ATTACK, ABILITY.middle, { at: MID }, "standardAOEs"), [{ t: "aoe", x: 50, y: 50, r: 10 }]);
  assert.throws(
    () => drawn(ATTACK, ABILITY.cast, { at: MID }, "standardAOEs"),
    "standardAOEs: the ability has no shape to draw (single-target)",
  );
  assert.throws(() => drawn(ATTACK, ABILITY.unsized, { at: MID }, "genericAOEs"), "no shape to draw (unknown)");
});

test("the area around a spot with nothing in the way is the circle of its reach", () => {
  assert.deepEqual(
    areaAround(MID, () => true, 10),
    { c: MID, r: 10 },
  );
});

test("the area around a spot stops at what is not open, and is drawn where its rule is true", () => {
  const hit: Overlay = { t: "aoe", x: 62, y: 50, r: 8 };
  const zone = areaAround(MID, missedBy([hit]), 10);
  assert.isTrue(inZone([45, 50], zone));
  assert.isFalse(inZone([56, 50], zone), "in the attack");
  assert.isFalse(inZone([50, 61], zone), "past the reach");
  drawnMatchesRule(zone);
});

test("the area with no reach runs to the arena's edge", () => {
  const zone = areaAround(MID, missedBy([{ t: "aoe", x: 50, y: 20, r: 10 }]));
  assert.isTrue(inZone([1, 99], zone));
  assert.isFalse(inZone([50, 25], zone));
  assert.isFalse(inZone([50, 5], zone), "behind the attack: no straight line from the spot");
  drawnMatchesRule(zone);
});

test("the area with no reach is the same whether its rule or its drawing is read first", () => {
  const open = missedBy([{ t: "aoe", x: 50, y: 20, r: 10 }]);
  const ruleFirst = areaAround(MID, open),
    drawingFirst = areaAround(MID, open);
  assert.isTrue("fn" in ruleFirst && "fn" in drawingFirst);
  if (!("fn" in ruleFirst && "fn" in drawingFirst)) return;
  const shown = drawingFirst.show;
  assert.isTrue(ruleFirst.fn([1, 99]));
  assert.deepEqual(ruleFirst.show, shown);
  assert.strictEqual(drawingFirst.show, shown, "drawn once");
});

test("missedBy: the same answer as asking every attack, near and far from each one", () => {
  const hits: Overlay[] = [
    { t: "aoe", x: 30, y: 30, r: 8 },
    { t: "band", x: 10, y: 80, x2: 90, y2: 60, w: 6 },
    {
      t: "poly",
      pts: [
        [60, 10],
        [95, 15],
        [80, 45],
      ],
    },
    {
      t: "raidwide",
      cover: [
        [0, 0],
        [100, 0],
        [100, 50],
        [0, 50],
      ],
    },
  ];
  const open = missedBy(hits);
  for (let x = -2; x <= 102; x += 0.7)
    for (let y = -2; y <= 102; y += 0.7) {
      const every = x >= 0 && x <= 100 && y >= 0 && y <= 100 && !hits.some((o) => attackHits(o, [x, y]));
      assert.equal(open([x, y]), every, `at (${x}, ${y})`);
    }
});

test("the floor but the attacks: every shape of attack is a hole, and the rule matches the drawing", () => {
  const hits: Overlay[] = [
    ...ATTACK.fromBossmod(ABILITY.middle, [20, 20]),
    ...ATTACK.fromBossmod(ABILITY.laneEast, [85, 0], 180),
    ...ATTACK.fromBossmod({ shape: "cone", range: 12, angle: 90 }, [50, 100], 0),
    ...ATTACK.halfArena("west"),
  ];
  const zone = floorBut(hits);
  if (!("fn" in zone)) throw new Error("a rule zone");
  assert.equal(zone.holes?.length, 4);
  assert.isTrue(inZone(zone.label, zone));
  assert.isFalse(inZone([85, 50], zone));
  assert.isTrue(inZone([60, 20], zone));
  // The zone is the floor with holes, not polygons: compare the rule with the holes by hand.
  assert.isFalse(inZone([10, 90], zone), "the west half");
  assert.isFalse(inZone([50, 80], zone), "the cone");
});

test("the floor but a ring keeps the ring's middle; its shown spot is the open point nearest the middle", () => {
  const zone = floorBut(ATTACK.fromBossmod(ABILITY.ring, [30, 30]));
  if (!("fn" in zone)) throw new Error("a rule zone");
  assert.isTrue(inZone([30, 30], zone));
  assert.isFalse(inZone(MID, zone));
  assert.isBelow(dist(zone.label, [30, 30]), 10.01);
});

test("attacks that leave no floor are refused, and so is a piece that is not an attack on the floor", () => {
  assert.throws(() => floorBut([{ t: "lane", rect: [-1, -1, 101, 101] }]), "the attacks leave no floor to stand on");
  assert.throws(() => floorBut([{ t: "rock", x: 80, y: 80 }]), "no builder cuts a rock out of the floor");
});

test("a part whose spot is in one of its own attacks fails at build, with the attack's place", () => {
  const hit: Overlay = { t: "aoe", x: 50, y: 50, r: 10 };
  assert.throws(
    () => checked("towers", { zone: { c: [52, 50], r: 4 }, reveal: [hit], hits: [hit] }),
    "towers: the spot (52.0, 50.0) is in an attack of its own step (aoe at (50.0, 50.0))",
  );
  const part = { zone: { c: [80, 50] as Point, r: 4 }, reveal: [hit], hits: [hit] };
  assert.equal(checked("towers", part), part);
});

test("the area's rule agrees with its drawn outline at every point, near the spot and far off", () => {
  const hits: Overlay[] = [
    { t: "aoe", x: 62, y: 50, r: 8 },
    ...ATTACK.fromBossmod(ABILITY.cleave, [50, 50], 30),
    ...ATTACK.fromBossmod(ABILITY.laneWest, [15, 0], 180),
  ];
  // The last spot is on the wall, so some of its rays have no length.
  for (const spot of [
    [46, 58],
    [40.3, 71.7],
    [0, 50],
  ] as Point[]) {
    const zone = areaAround(spot, missedBy(hits));
    if (!("fn" in zone) || !("poly" in zone.show[0])) throw new Error("a drawn rule zone");
    const { poly } = zone.show[0];
    for (let y = 0; y <= 100; y += 0.5)
      for (let x = 0; x <= 100; x += 0.5) {
        const p: Point = [x, y];
        assert.equal(zone.fn(p), dist(p, spot) < 1e-9 || (inPoly(p, poly) && missedBy(hits)(p)), `at (${x}, ${y})`);
      }
  }
});
