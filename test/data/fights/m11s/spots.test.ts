import { assert, test } from "vitest";
import { asLine, COMET_FIXED_LIST, cometFixed, METEOR_DROP, meteorDropOf, spotOf } from "../../../../src/data/fights/m11s/spots";

test("a spot's words become a line of their own", () => {
  assert.equal(asLine("far SW, at the end of the SW row"), "Far SW, at the end of the SW row.");
});

test("spotOf gives the spot of a slot that does the mechanic, and fails for any other slot", () => {
  assert.equal(spotOf(METEOR_DROP, "M1"), "NE, in max melee");
  assert.throws(() => spotOf(METEOR_DROP, "MT"), "No spot for MT");
});

test("only the tanks and melee have a fixed Comet spot", () => {
  assert.equal(COMET_FIXED_LIST, "MT NW, OT NE, M1 SW, M2 SE");
  assert.equal(cometFixed("OT"), "NE");
  assert.equal(cometFixed("H1"), undefined);
});

test("H2's meteor spot in full says how far out it goes", () => {
  assert.equal(meteorDropOf("H2"), "SW, in a row with the first SW rock, about halfway to the edge");
  assert.equal(meteorDropOf("R2"), "NE, in max melee");
});
