import { assert, describe, test } from "vitest";
import { M11S } from "../../src/data/fights/m11s";
import { DRILLS } from "../../src/data/fights/m11s/drills";
import { inZone, rotZone, stepZone, zoneCenter } from "../../src/lib/geometry";
import { READY_SLOTS } from "../../src/lib/party";
import { answerStep, buildPattern, drillFor, drillsFor, inFightOrder, kindsOf, statusAfter } from "../../src/lib/practice";
import { practiceDrill } from "../../src/lib/reference";
import type { Point, StepResult } from "../../src/types";
import { ENGINE_FIGHTS } from "../fights";
import { slotsOf } from "../slots";

/** The middle of the correct area of the next step, which is always inside it. */
function correctSpot(pattern: ReturnType<typeof buildPattern>, results: StepResult[]): Point {
  const base = stepZone(pattern.scene.steps[results.length], results);
  if (!base) throw new Error("no zone");
  return zoneCenter(rotZone(base, pattern.quarterTurns));
}

describe.each(ENGINE_FIGHTS)("$id", (fight) => {
  test("your drills are the ones your role plays, in fight order", () => {
    for (const slot of READY_SLOTS) {
      const mine = drillsFor(fight.drills, slot);
      assert.deepEqual(
        mine.map((d) => d.id),
        fight.drills
          .filter((d) => drillFor(d, slot))
          .map((d) => d.id)
          .sort((a, b) => practiceDrill(fight, a).order - practiceDrill(fight, b).order),
        slot,
      );
      for (let i = 1; i < mine.length; i++) assert.isAtMost(inFightOrder(mine[i - 1], mine[i]), 0, slot);
    }
  });

  test("the same code builds the same pattern", () => {
    for (const m of fight.drills) {
      const s = slotsOf(fight, m.id)[0];
      const a = buildPattern(m, s, "AB23");
      const b = buildPattern(m, s, "AB23");
      assert.equal(a.quarterTurns, b.quarterTurns, m.id);
      assert.equal(JSON.stringify(a.scene.overlays), JSON.stringify(b.scene.overlays), m.id);
    }
  });

  test("every mechanic can be answered correct, step by step, and then it is done", () => {
    for (const m of fight.drills) {
      const pattern = buildPattern(m, slotsOf(fight, m.id)[0], "K7Q2");
      const results: StepResult[] = [];
      for (let i = 0; i < pattern.scene.steps.length; i++) {
        const r = answerStep(pattern.scene, pattern.quarterTurns, results, correctSpot(pattern, results));
        if (!r) throw new Error(`${m.id} step ${i + 1}: no answer`);
        assert.isTrue(r.correct, `${m.id} step ${i + 1}`);
        results.push(r);
        assert.equal(statusAfter(pattern.scene, results), i < pattern.scene.steps.length - 1 ? "correct" : "ask");
      }
      assert.isNull(answerStep(pattern.scene, pattern.quarterTurns, results, [50, 50]), `${m.id}: nothing left to answer`);
    }
  });
});

test("an incorrect spot waits for Next step, and its puddle drops in the correct area", () => {
  const m = DRILLS.find((x) => x.build("H1", x.variants?.[0] ?? null).steps.some((s) => s.drop));
  if (!m) throw new Error("no mechanic drops a puddle");
  const pattern = buildPattern(m, "H1", "K7Q2");
  const results: StepResult[] = [];
  // Answer correct until the first step that drops a puddle, then miss it.
  while (!pattern.scene.steps[results.length].drop) {
    const r = answerStep(pattern.scene, pattern.quarterTurns, results, correctSpot(pattern, results));
    if (r) results.push(r);
  }
  const incorrect = answerStep(pattern.scene, pattern.quarterTurns, results, [-50, -50]);
  if (!incorrect?.drop) throw new Error("no puddle");
  assert.isFalse(incorrect.correct);
  assert.isTrue(inZone(incorrect.drop, incorrect.z), "the puddle goes where it should have gone");
  assert.equal(statusAfter(pattern.scene, [...results, incorrect]), results.length + 1 < pattern.scene.steps.length ? "incorrect" : "ask");
});

test("a weapon mechanic is a party stack, proteans or a light party stack; most mechanics are one kind", () => {
  assert.deepEqual(kindsOf(practiceDrill(M11S, "m-assault")), ["stack", "protean", "lightPartyStack"]);
  assert.deepEqual(kindsOf(practiceDrill(M11S, "m-ultimate")), ["stack", "protean", "lightPartyStack"]);
  assert.deepEqual(kindsOf(practiceDrill(M11S, "m-orbital")), ["sequence"]);
});
