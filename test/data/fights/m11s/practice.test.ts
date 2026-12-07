// Practice's rules on M11S's own drills: a puddle drop sequence, and the kinds of its mechanics.
import { assert, test } from "vitest";
import { M11S } from "../../../../src/data/fights/m11s";
import { DRILLS } from "../../../../src/data/fights/m11s/drills";
import { inZone, rotZone, stepZone, zoneCenter } from "../../../../src/lib/geometry";
import { answerStep, buildPattern, kindsOf, statusAfter } from "../../../../src/lib/practice";
import { practiceDrill } from "../../../../src/lib/reference";
import type { Point, StepResult } from "../../../../src/types";

/** The middle of the correct area of the next step, which is always inside it. */
function correctSpot(pattern: ReturnType<typeof buildPattern>, results: StepResult[]): Point {
  const base = stepZone(pattern.scene.steps[results.length], results);
  if (!base) throw new Error("no zone");
  return zoneCenter(rotZone(base, pattern.quarterTurns));
}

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
  assert.isTrue(inZone(incorrect.drop, incorrect.zone), "the puddle goes where it should have gone");
  assert.equal(statusAfter(pattern.scene, [...results, incorrect]), results.length + 1 < pattern.scene.steps.length ? "incorrect" : "ask");
});

test("a weapon mechanic is a party stack, proteans or a light party stack; most mechanics are one kind", () => {
  assert.deepEqual(kindsOf(practiceDrill(M11S, "m-assault")), ["stack", "protean", "lightPartyStack"]);
  assert.deepEqual(kindsOf(practiceDrill(M11S, "m-ultimate")), ["stack", "protean", "lightPartyStack"]);
  assert.deepEqual(kindsOf(practiceDrill(M11S, "m-orbital")), ["sequence"]);
});
