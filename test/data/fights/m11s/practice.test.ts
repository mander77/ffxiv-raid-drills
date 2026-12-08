// Practice's rules on M11S's own drills: a puddle drop sequence, the kinds of its mechanics, and
// the boss's facing arrow in Assault Evolved.
import { assert, test } from "vitest";
import { M11S } from "../../../../src/data/fights/m11s";
import { DRILLS } from "../../../../src/data/fights/m11s/drills";
import { arenaPieces } from "../../../../src/lib/arenaPieces";
import { HALO_R } from "../../../../src/lib/drawSizes";
import { coversFacing, facingAsked } from "../../../../src/lib/facing";
import { inZone, rotZone, stepZone, zoneCenter } from "../../../../src/lib/geometry";
import { answerStep, buildPattern, kindsOf, statusAfter } from "../../../../src/lib/practice";
import { practiceDrill } from "../../../../src/lib/reference";
import type { Point, SlotName, StepResult } from "../../../../src/types";
import { eachOf } from "../../../codes";
import { ASSAULT_CODES } from "../../../m11sCodes";
import { slotsOf } from "../../../slots";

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

test("Assault Evolved: on every pattern, the marks over the boss's arrow fade while you look for the first weapon", () => {
  const m = DRILLS.find((x) => x.id === "m-assault");
  if (!m) throw new Error("no Assault Evolved drill");
  const ring = M11S.arena.hitbox;
  for (const slot of slotsOf(M11S, m.id))
    eachOf(ASSAULT_CODES, (code) => {
      const { scene, quarterTurns } = buildPattern(m, slot, code);
      const a = arenaPieces({ scene, quarterTurns, results: [], showLast: false, hint: false, sizes: M11S.arena });
      const boss = facingAsked(scene.steps[0], a.boss);
      if (!boss) throw new Error("the first weapon's step does not ask about his facing");
      const marks: [SlotName, Point, number?][] = [
        ...a.others,
        ...(a.myStart ? [[slot, a.myStart, HALO_R] as [SlotName, Point, number]] : []),
      ];
      const hiding = marks.filter(([, at, half]) => coversFacing(at, boss, ring, half)).map(([who]) => who);
      // The tanks rest in front of him, where his arrow points: without the fade it is hidden.
      assert.includeMembers(hiding, ["MT", "OT"], `${slot}: the tanks stand over the arrow`);
      assert.sameMembers([...a.faded], hiding, `${slot}: every mark over the arrow fades, and no other`);
    });
});
