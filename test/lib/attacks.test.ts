// The standard attacks: each one draws to scale from yalms, and every shape of BossMod ability
// turns into one. Every ability of the fights' own sources is in test/data/fights/attacks.test.ts.
import { assert, test } from "vitest";
import { type BossmodShape, standardAttacks } from "../../src/lib/attacks";
import { dist, polar } from "../../src/lib/geometry";
import type { Overlay, Point } from "../../src/types";

/** An arena 40 yalms across, 20 each way from its center: the tests' own choice. */
const A = standardAttacks(20);
const MID: Point = [50, 50];

/** An overlay of one kind, or a failed test. */
function kindOf<K extends Overlay["t"]>(o: Overlay | undefined, t: K): Extract<Overlay, { t: K }> {
  assert.equal(o?.t, t);
  return o as Extract<Overlay, { t: K }>;
}

test("yalms draw to the arena's scale: 40 yalms across is 100 units", () => {
  assert.equal(A.yalms(20), 50);
  assert.equal(standardAttacks(25).yalms(25), 50, "a bigger arena draws the same yalms smaller");
  assert.equal(kindOf(A.circle(MID, 8), "aoe").r, 20);
  const d = kindOf(A.donut(MID, 5, 60), "donut");
  assert.deepEqual([d.r1, d.r2], [12.5, 150]);
});

test("a raidwide is the whole arena, with no size of its own", () => {
  assert.deepEqual(A.raidwide(), { t: "raidwide" });
});

test("a cone is as wide and as long as its size, toward its facing", () => {
  const c = kindOf(A.cone(MID, 90, 90, 20), "poly");
  assert.deepEqual(c.pts[0], MID, "it starts at its source");
  for (const p of c.pts.slice(1)) assert.closeTo(dist(MID, p), 50, 1e-9);
  const [first, , last] = c.pts.slice(1);
  assert.deepEqual(first, polar(45, 50, MID));
  assert.deepEqual(last, polar(135, 50, MID));
  assert.isAbove(kindOf(A.cone(MID, 0, 180, 20), "poly").pts.length, 4, "a wide cone keeps its round edge");
});

test("a line runs from its source toward its facing, and can start behind it", () => {
  const l = kindOf(A.line([50, 100], 0, 20, 6), "band");
  assert.deepEqual([l.x, l.y], [50, 100]);
  assert.closeTo(l.x2, 50, 1e-9);
  assert.closeTo(l.y2, 50, 1e-9);
  assert.equal(l.w, 15);
  const back = kindOf(A.line(MID, 90, 10, 4, 4), "band");
  assert.closeTo(back.x, 40, 1e-9);
});

test("a line stack is a line the players stand in together", () => {
  const l = kindOf(A.lineStack([50, 100], 0, 20, 6), "band");
  assert.deepEqual(l, { ...kindOf(A.line([50, 100], 0, 20, 6), "band"), stack: true });
  assert.notOk(kindOf(A.line([50, 100], 0, 20, 6), "band").stack, "a line to dodge is not one");
});

test("a cross is two lines through its middle, each reaching its length to both sides", () => {
  const [a, b] = A.cross(MID, 0, 40, 10).map((o) => kindOf(o, "band"));
  assert.closeTo(dist([a.x, a.y], [a.x2, a.y2]), 200, 1e-9);
  assert.closeTo(a.x, 50, 1e-9);
  assert.closeTo(b.y, 50, 1e-9);
  assert.equal(a.w, 25);
});

test("half the arena, with and without its knockback", () => {
  assert.deepEqual(kindOf(A.halfArena("west")[0], "lane").rect, [0, 0, 50, 100]);
  const push = A.halfArena("east", { from: MID, distance: 10 });
  assert.equal(push.length, 9, "the half, then the arrows");
  for (const g of A.knockback(MID, 10).map((o) => kindOf(o, "knockback"))) assert.closeTo(dist([g.x, g.y], [g.x2, g.y2]), 25, 1e-9);
});

test("a knockback on a player is one arrow from the player, straight away from its source", () => {
  const [only, ...more] = A.knockback(MID, 10, [60, 50]);
  assert.isEmpty(more);
  const a = kindOf(only, "knockback");
  assert.deepEqual([a.x, a.y], [60, 50], "it starts where the player stands");
  assert.deepEqual([a.x2, a.y2], [85, 50], "it lands 10 yalms further from the source");
  assert.deepEqual(A.thrown([10, 20], [30, 40]), { t: "knockback", x: 10, y: 20, x2: 30, y2: 40 });
});

test("a puddle keeps its life, and a tower its soak count", () => {
  assert.equal(kindOf(A.puddle(MID, 6, 3), "puddle").life, 3);
  assert.notProperty(A.puddle(MID, 6), "life", "with no life, it stays");
  const t = kindOf(A.tower(MID, 4, 2), "tower");
  assert.deepEqual([t.r, t.soak], [10, 2]);
});

/** A BossMod ability of each shape, as a fight's source.gen.ts gives it. */
const ABILITIES = {
  circle: { shape: "circle", range: 6 },
  donut: { shape: "donut", inner: 5, range: 60 },
  cone: { shape: "cone", range: 60, angle: 30 },
  rect: { shape: "rect", range: 60, width: 6 },
  cross: { shape: "cross", range: 40, width: 10 },
  single: { shape: "single-target" },
  unknown: { shape: "unknown", text: "???" },
} as const satisfies Record<string, BossmodShape>;

test("each BossMod ability turns into its standard attack", () => {
  assert.deepEqual(A.fromBossmod(ABILITIES.circle, MID), [A.circle(MID, 6)]);
  assert.deepEqual(A.fromBossmod(ABILITIES.donut, MID), [A.donut(MID, 5, 60)]);
  assert.deepEqual(A.fromBossmod(ABILITIES.cone, MID, 45), [A.cone(MID, 45, 30, 60)]);
  assert.deepEqual(A.fromBossmod(ABILITIES.rect, MID), [A.line(MID, 0, 60, 6)]);
  assert.deepEqual(A.fromBossmod(ABILITIES.cross, MID), A.cross(MID, 0, 40, 10));
  assert.equal(A.fromBossmod(ABILITIES.cross, MID).length, 2);
  assert.deepEqual(A.fromBossmod(ABILITIES.single, MID), [], "a single-target hit draws nothing");
  assert.deepEqual(A.fromBossmod(ABILITIES.unknown, MID), [{ t: "unknown", x: 50, y: 50 }]);
});

test("every ability with a shape draws something", () => {
  for (const [name, ability] of Object.entries(ABILITIES)) {
    const os = A.fromBossmod(ability, MID);
    if (ability.shape !== "single-target") assert.isAbove(os.length, 0, name);
  }
});

test("proteans are eight cones out from the boss, evenly around him", () => {
  const cones = A.proteans(MID, 30, 20).map((o) => kindOf(o, "poly"));
  assert.equal(cones.length, 8);
  cones.forEach((c, i) => {
    assert.deepEqual(c.pts[0], MID, "each starts at the boss");
    const [middle, want] = [c.pts[2], polar(45 * i, 50, MID)];
    assert.closeTo(middle?.[0] ?? Number.NaN, want[0], 1e-9, `cone ${i} points to its clock spot`);
    assert.closeTo(middle?.[1] ?? Number.NaN, want[1], 1e-9);
  });
});
