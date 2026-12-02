// The Cheat Sheet's lookups into a fight's cards, drills and reference.
import { assert, test } from "vitest";
import { M11S } from "../../src/data/fights/m11s";
import * as ref from "../../src/lib/reference";

const learnCard = (id: string) => ref.learnCard(M11S, id);
const slotAnswer = (id: string, slot: "H1" | "H2") => ref.slotAnswer(M11S, id, slot);
const referenceByPhase = () => ref.referenceByPhase(M11S);

test("the mechanics come in four phases, in order", () => {
  assert.deepEqual(
    referenceByPhase().map((p) => p.phase.split(":")[0]),
    ["Phase 1", "Phase 2", "Phase 3", "Phase 4"],
  );
});

test("an id that is not a Learn card throws", () => {
  assert.throws(() => learnCard("k-nothing"));
});

test("only the answers that differ between H1 and H2 are your own", () => {
  assert.match(slotAnswer("k-sword", "H1") ?? "", /on his left/);
  assert.match(slotAnswer("k-sword", "H2") ?? "", /on his right/);
  assert.equal(slotAnswer("k-axe", "H1"), undefined);
});
