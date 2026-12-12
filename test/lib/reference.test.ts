// The Cheat Sheet's lookups into a fight's cards, drills and reference, on the made-up test fight.
// M11S's own reference is in test/data/fights/m11s/reference.test.ts.
import { assert, test } from "vitest";
import { partyOf } from "../../src/lib/party";
import * as ref from "../../src/lib/reference";
import type { FightData, QuizItem } from "../../src/types";
import { TEST_FIGHT } from "../fixtures/testFight";

/** A Learn card in a phase, whose answer is the same for every role, or names your light party. */
const card = (id: string, phase: string, byLightParty = false): QuizItem => ({
  id,
  order: 1,
  phase,
  time: "0:10",
  build: (role) => ({
    prompt: "Where do you go?",
    options: [{ text: byLightParty ? `Light party ${partyOf(role).lp}'s side.` : "South.", correct: true }, { text: "North." }],
    why: ["The test says so."],
    rule: ["Test rule."],
  }),
});

/** The test fight with three Learn cards in two phases, each a mechanic of the reference. */
const TWO_PHASES: FightData = {
  ...TEST_FIGHT,
  learnCards: [card("a", "Phase 1: A"), card("b", "Phase 1: A", true), card("c", "Phase 2: B")],
  reference: ["a", "b", "c"].map((id) => ({ name: id, picture: id, cards: [id], drills: [] })),
};

test("the mechanics come in their phases, in order", () => {
  assert.deepEqual(
    ref.referenceByPhase(TWO_PHASES).map((p) => [p.phase, p.entries.map((e) => e.name)]),
    [
      ["Phase 1: A", ["a", "b"]],
      ["Phase 2: B", ["c"]],
    ],
  );
  assert.deepEqual(
    ref.referenceByPhase(TEST_FIGHT).map((p) => p.phase),
    [ref.learnCard(TEST_FIGHT, "t-learn").phase],
  );
});

test("an id that is not a card or a drill throws", () => {
  assert.equal(ref.learnCard(TEST_FIGHT, "t-learn").id, "t-learn");
  assert.throws(() => ref.learnCard(TEST_FIGHT, "k-nothing"));
  assert.throws(() => ref.practiceDrill(TEST_FIGHT, "k-nothing"));
  assert.throws(() => ref.timelineCard(TEST_FIGHT, "k-nothing"));
});

test("only the answers that differ between H1 and H2 are your own", () => {
  assert.equal(ref.roleAnswer(TWO_PHASES, "b", "H1"), "Light party 1's side.");
  assert.equal(ref.roleAnswer(TWO_PHASES, "b", "H2"), "Light party 2's side.");
  assert.isUndefined(ref.roleAnswer(TWO_PHASES, "a", "H1"));
  assert.isUndefined(ref.roleAnswer(TEST_FIGHT, "t-learn", "H1"));
});
