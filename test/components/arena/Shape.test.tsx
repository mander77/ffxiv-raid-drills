// How Shape draws a piece, on the made-up test fight: a player's mark in its role's colour, a rock
// at the fight's rock radius, and the shadow a rock casts. M11S's own rocks are in test/data/fights/m11s/arenaPictures.test.tsx.
import { assert, test } from "vitest";
import { Shape } from "../../../src/components/arena/Shape";
import { standardAttacks } from "../../../src/lib/attacks";
import { dist } from "../../../src/lib/geometry";
import { markJobType, partyOf, ROLE_NAMES } from "../../../src/lib/party";
import type { Overlay, Point } from "../../../src/types";
import { TEST_FIGHT } from "../../fixtures/testFight";
import { render } from "../../render";

const ROCK: Point = [10, 90];
const BOSS: Point = [50, 50];
/** The test fight's rock radius, in arena units. */
const ROCK_R = TEST_FIGHT.arena.rockR ?? Number.NaN;
/** The standard attacks on an arena 50 yalms across each way: one yalm is one arena unit. */
const ATTACK = standardAttacks(50);
/** A raidwide from the boss that the rock blocks. */
const shockwave = (from: Point, rock: Point): Overlay => ATTACK.lineOfSight(from, rock, ROCK_R);
/** True when the rock hides p from an attack sent out from `from`: the straight line from `from`
    to p passes through the rock. */
function behindRock(from: Point, rock: Point, p: Point): boolean {
  const v: Point = [p[0] - from[0], p[1] - from[1]],
    len2 = v[0] * v[0] + v[1] * v[1];
  const k = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((rock[0] - from[0]) * v[0] + (rock[1] - from[1]) * v[1]) / len2));
  return dist([from[0] + v[0] * k, from[1] + v[1] * k], rock) < ROCK_R;
}

/** One piece, drawn on its own. */
const drawn = (o: Overlay): HTMLElement =>
  render(
    <svg role="img" aria-label="piece">
      <Shape overlay={o} />
    </svg>,
  ).container;

/** The polygons a piece draws, each as its list of corners. */
function polygonsOf(o: Overlay): Point[][] {
  return [...drawn(o).querySelectorAll("polygon")].map((p) =>
    (p.getAttribute("points") ?? "").split(" ").map((xy): Point => {
      const [x, y] = xy.split(",").map(Number);
      return [x, y];
    }),
  );
}

/** How close the edge from a to b comes to c. */
function edgeDist(a: Point, b: Point, c: Point): number {
  const v: Point = [b[0] - a[0], b[1] - a[1]],
    len2 = v[0] * v[0] + v[1] * v[1];
  const k = Math.max(0, Math.min(1, ((c[0] - a[0]) * v[0] + (c[1] - a[1]) * v[1]) / len2));
  return dist([a[0] + v[0] * k, a[1] + v[1] * k], c);
}

/** The polygon's edges, each as its two corners. */
const edgesOf = (poly: readonly Point[]): [Point, Point][] => poly.map((p, i) => [p, poly[(i + 1) % poly.length]]);

// A mark has no role for a screen reader to find, so the test reads its colour class (arena.css).
test.each(ROLE_NAMES)("%s's mark shows its role, in its job type's colour", (role) => {
  const g = drawn({ t: "mark", x: 50, y: 50, label: role }).querySelector("g.mk");
  assert.equal(g?.textContent, role);
  assert.isTrue(g?.classList.contains(markJobType(partyOf(role).jobType)));
});

test("a rock is drawn at the size it blocks: never smaller, and not much bigger", () => {
  const [rock] = polygonsOf({ t: "rock", x: ROCK[0], y: ROCK[1] });
  // Rounded to 2 decimals in the drawing: a hair of slack.
  for (const [a, b] of edgesOf(rock)) assert.isAtLeast(edgeDist(a, b, ROCK), ROCK_R - 0.01, "every edge outside the circle it blocks");
  for (const p of rock) assert.isAtMost(dist(p, ROCK), ROCK_R * 1.15, "every corner close to that circle");
});

test("a cracked rock still reaches out to the size it blocks", () => {
  const pieces = polygonsOf({ t: "rock", x: ROCK[0], y: ROCK[1], state: "broken" });
  assert.lengthOf(pieces, 4);
  // The outer edges: both ends on the rock's outline, not on a crack inside it.
  const outer = pieces.flatMap(edgesOf).filter(([a, b]) => dist(a, ROCK) >= ROCK_R && dist(b, ROCK) >= ROCK_R);
  assert.isAtLeast(outer.length, 6);
  for (const [a, b] of outer) assert.isAtLeast(edgeDist(a, b, ROCK), ROCK_R - 0.01);
});

test("a player the rock hides looks hidden: the drawn rock and its shadow hold every hidden spot", () => {
  const [rock] = polygonsOf({ t: "rock", x: ROCK[0], y: ROCK[1] });
  const wave = shockwave(BOSS, ROCK);
  assert.ok(wave.t === "raidwide" && wave.cover);
  const shadow = wave.cover;
  // Even-odd point in polygon.
  const inside = (p: Point, poly: readonly Point[]): boolean =>
    edgesOf(poly).reduce(
      (odd, [a, b]) => (a[1] > p[1] !== b[1] > p[1] && p[0] < a[0] + ((p[1] - a[1]) * (b[0] - a[0])) / (b[1] - a[1]) ? !odd : odd),
      false,
    );
  // Every spot near the rock, on a grid a quarter unit apart, that BossMod's line of sight hides.
  let hidden = 0;
  for (let x = 0; x <= 20; x += 0.25)
    for (let y = 80; y <= 100; y += 0.25) {
      const p: Point = [x, y];
      if (!behindRock(BOSS, ROCK, p)) continue;
      hidden++;
      assert.ok(inside(p, rock) || inside(p, shadow), `(${x}, ${y}) is hidden, and looks it`);
    }
  assert.isAbove(hidden, 100);
});

test("a raidwide with a shadow leaves the shadow out of its tint and of its edge glow", () => {
  const wave = shockwave(BOSS, ROCK);
  const container = drawn(wave);
  const tint = container.querySelector(".tint"),
    glow = container.querySelector(".glow"),
    clip = container.querySelector("clipPath");
  assert.ok(tint && glow && clip);
  assert.equal(glow.getAttribute("clip-path"), `url(#${clip.id})`);
  assert.equal(clip.querySelector("path")?.getAttribute("d"), tint.getAttribute("d"));
});
