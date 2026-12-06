// MechanicIcon: the icon of each kind of mechanic, drawn in its square.
import { cleanup } from "@testing-library/react";
import { assert, test } from "vitest";
import { KINDS } from "../../src/lib/kinds";
import type { DrillKind } from "../../src/types";
import { kindSquare } from "../render";

/** The square of a kind, found by its name, as a player pointing at it reads it. */

test("every kind has a name and draws an icon in its square", () => {
  for (const kind of Object.keys(KINDS) as DrillKind[]) {
    assert.ok(kindSquare(kind).querySelector("svg"), kind);
    cleanup();
  }
});
