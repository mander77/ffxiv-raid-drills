// MechanicIcon: the icon of each kind of mechanic, drawn in its square.
import { cleanup, render, screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { CastSquare } from "../../src/components/CastSquare";
import { KINDS } from "../../src/components/MechanicIcon";
import type { DrillKind } from "../../src/types";

/** The square of a kind, found by its name, as a player pointing at it reads it. */
function squareOf(kind: DrillKind) {
  render(<CastSquare mark={{ cats: [], kind }} />);
  return screen.getByTitle(KINDS[kind].name);
}

test("every kind has a name and draws an icon in its square", () => {
  for (const kind of Object.keys(KINDS) as DrillKind[]) {
    assert.ok(squareOf(kind).querySelector("svg"), kind);
    cleanup();
  }
});
