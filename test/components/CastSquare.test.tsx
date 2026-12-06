// CastSquare: a row's square, with its count of players.
import { cleanup, render, screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { CastSquare } from "../../src/components/CastSquare";
import { KINDS } from "../../src/lib/kinds";
import { kindSquare } from "../render";

/** The square of a kind, found by its name, as a player pointing at it reads it. */

test("a pair stack and a shared tank buster show 2 in the middle; a tank buster alone shows none", () => {
  assert.equal(kindSquare("pairStack").textContent, "2");
  cleanup();
  assert.equal(kindSquare("sharedTankBuster").textContent, "2");
  cleanup();
  assert.equal(kindSquare("tankBuster").textContent, "");
});

test("a tower shows how many players soak it, and nothing when the mechanic does not say", () => {
  render(<CastSquare mark={{ cats: [], kind: "towerKnockback", soak: 2 }} />);
  assert.equal(screen.getByTitle(KINDS.towerKnockback.name).textContent, "2");
  cleanup();
  assert.equal(kindSquare("tower").textContent, "");
  cleanup();
  render(<CastSquare mark={{ cats: [], kind: "tankTower", soak: 1 }} />);
  assert.equal(screen.getByTitle(KINDS.tankTower.name).textContent, "1");
});
