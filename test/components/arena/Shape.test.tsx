// How Shape draws a piece: a player's mark in its role's colour, and on every fight with rocks
// (ENGINE_FIGHTS), a rock at the fight's rock radius and the shadow a rock casts.
import { assert, describe, test } from "vitest";
import { standardAttacks } from "../../../src/lib/attacks";
import { dist } from "../../../src/lib/geometry";
import { markJobType, partyOf, ROLE_NAMES } from "../../../src/lib/party";
import type { Overlay, Point } from "../../../src/types";
import { behindRock, drawnPiece, edgeDist, edgesOf, insidePolygon, polygonsOf } from "../../arena";
import { ENGINE_FIGHTS } from "../../fights";
import { TEST_FIGHT } from "../../fixtures/testFight";

const ROCK: Point = [10, 90];
const BOSS: Point = [50, 50];
/** The standard attacks on an arena 50 yalms across each way: one yalm is one arena unit, so a
    rock's radius in arena units is its radius in yalms. */
const ATTACK = standardAttacks(50);

// A mark has no role for a screen reader to find, so the test reads its colour class (arena.css).
test.each(ROLE_NAMES)("%s's mark shows its role, in its job type's colour", (role) => {
  const g = drawnPiece({ t: "mark", x: 50, y: 50, label: role }, TEST_FIGHT).querySelector("g.mk");
  assert.equal(g?.textContent, role);
  assert.isTrue(g?.classList.contains(markJobType(partyOf(role).jobType)));
});

describe.each(ENGINE_FIGHTS.filter((f) => f.arena.rockR))("$id: a rock", (fight) => {
  const r = fight.arena.rockR ?? Number.NaN;
  /** A raidwide from the boss that the rock blocks. */
  const shockwave = (): Overlay => ATTACK.lineOfSight(BOSS, ROCK, r);

  test("is drawn at the size it blocks: never smaller, and not much bigger", () => {
    const [rock] = polygonsOf({ t: "rock", x: ROCK[0], y: ROCK[1] }, fight);
    // Rounded to 2 decimals in the drawing: a hair of slack.
    for (const [a, b] of edgesOf(rock)) assert.isAtLeast(edgeDist(a, b, ROCK), r - 0.01, "every edge outside the circle it blocks");
    for (const p of rock) assert.isAtMost(dist(p, ROCK), r * 1.15, "every corner close to that circle");
  });

  test("cracked, still reaches out to the size it blocks", () => {
    const pieces = polygonsOf({ t: "rock", x: ROCK[0], y: ROCK[1], state: "broken" }, fight);
    assert.lengthOf(pieces, 4);
    // The outer edges: both ends on the rock's outline, not on a crack inside it.
    const outer = pieces.flatMap(edgesOf).filter(([a, b]) => dist(a, ROCK) >= r && dist(b, ROCK) >= r);
    assert.isAtLeast(outer.length, 6);
    for (const [a, b] of outer) assert.isAtLeast(edgeDist(a, b, ROCK), r - 0.01);
  });

  test("makes a player it hides look hidden: the drawn rock and its shadow hold every hidden spot", () => {
    const [rock] = polygonsOf({ t: "rock", x: ROCK[0], y: ROCK[1] }, fight);
    const wave = shockwave();
    assert.ok(wave.t === "raidwide" && wave.cover);
    const shadow = wave.cover;
    // Every spot near the rock, on a grid a quarter unit apart, that the line of sight hides.
    let hidden = 0;
    for (let x = 0; x <= 20; x += 0.25)
      for (let y = 80; y <= 100; y += 0.25) {
        const p: Point = [x, y];
        if (!behindRock(BOSS, ROCK, r, p)) continue;
        hidden++;
        assert.ok(insidePolygon(p, rock) || insidePolygon(p, shadow), `(${x}, ${y}) is hidden, and looks it`);
      }
    assert.isAbove(hidden, 100);
  });

  test("leaves its shadow out of a raidwide's tint and edge glow", () => {
    const container = drawnPiece(shockwave(), fight);
    const tint = container.querySelector(".tint"),
      glow = container.querySelector(".glow"),
      clip = container.querySelector("clipPath");
    assert.ok(tint && glow && clip);
    assert.equal(glow.getAttribute("clip-path"), `url(#${clip.id})`);
    assert.equal(clip.querySelector("path")?.getAttribute("d"), tint.getAttribute("d"));
  });
});
