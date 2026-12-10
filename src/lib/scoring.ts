// The one rule that scores a click: Practice (answerStep), the run (answerFightStep) and the
// correct route of Watch the Correct Moves (correctRoute) all call it, so a spot that is correct
// on one tab is correct on every tab.
import type { Point, Step, StepResult, Zone } from "../types";
import { inZone, rotZone, stepZone, whyNotAt, zoneCenter } from "./geometry";

/** The correct zone of a step, turned with the arena (`quarterTurns` quarter turns). `results` are the answers
    to the steps before it: a zone can depend on them (where a puddle dropped, for example).
    Undefined when the step has no zone. */
export function askedZone(step: Step, results: readonly StepResult[], quarterTurns: number): Zone | undefined {
  const base = stepZone(step, [...results]);
  return base && rotZone(base, quarterTurns);
}

/** Score a click at p on a step: correct when p is in the step's zone. An incorrect click keeps
    the reason, when the step can give one. A puddle drops where you clicked, or in the middle of
    the zone after an incorrect click. `p` null means no click: the middle of the zone. Only a
    step missed in the run gives it (Watch the Correct Moves answers with the correct route's
    spot). A `missed` step (you were too slow) is incorrect wherever p is, with no reason. Null
    when the step has no zone. */
export function scoreClick(
  step: Step,
  results: readonly StepResult[],
  quarterTurns: number,
  p: Point | null,
  missed = false,
): StepResult | null {
  const z = askedZone(step, results, quarterTurns);
  if (!z) return null;
  const at = p ?? zoneCenter(z);
  const correct = !missed && inZone(at, z);
  const why = correct || missed ? undefined : whyNotAt(step, [...results], at, quarterTurns);
  return { spot: at, correct, zone: z, drop: step.drop ? (correct ? at : zoneCenter(z)) : null, ...(why ? { why } : {}) };
}
