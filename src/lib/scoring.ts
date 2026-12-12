// The one rule that scores a click: Practice (answerStep), the run (answerFightStep) and the
// correct route of Watch the Correct Moves (correctRoute) all call it, so a spot that is correct
// on one tab is correct on every tab. The step rules it reads live here too: a step's zone
// (stepZone), why a click is incorrect (whyNotAt) and the attacks a step sets off (attacksOf).
import type { CircleZone, Overlay, Point, Step, StepResult, Zone } from "../types";
import { dist, inZone, isAttack, isPoint, openNear, rot, rotZone, zoneCenter } from "./geometry";

/** The zone a step asks for: its fixed zone, or the zone built from the answers so far. A
    free-for-all spread (`Step.spread.freeForAll`) also cuts out a spread around every other player
    with a spot in the step's `party`. */
export function stepZone(step: Step, results: StepResult[]): Zone | undefined {
  const z = step.zoneFrom ? step.zoneFrom(results) : step.zone;
  return z && step.spread?.freeForAll ? clearOfOthers(z, step) : z;
}
/** Zone z with a circle of the step's spread radius cut out around each other player's spot. */
function clearOfOthers(z: Zone, step: Step): Zone {
  const r = step.spread?.r ?? 0;
  const holes: CircleZone[] = Object.values(step.party ?? {}).flatMap((p) => (isPoint(p) ? [{ c: p, r }] : []));
  if (!holes.length) return z;
  const fn = (p: Point): boolean => inZone(p, z) && holes.every((h) => dist(p, h.c) >= r);
  const center = zoneCenter(z),
    label = fn(center) ? center : (openNear(center, fn) ?? center);
  return "fn" in z ? { ...z, fn, label, holes: [...(z.holes ?? []), ...holes] } : { fn, label, show: [z], holes };
}

/** The attacks that go off when a step hits: its `hits` when it names them, or else the attacks
    it reveals and cues. */
export const attacksOf = (step: Step): Overlay[] => (step.hits ?? [...(step.reveal ?? []), ...(step.cue ?? [])]).filter(isAttack);

/** Why a click at p is not correct, when its step can say (`Step.whyNot`): for example the attack
    that hits you there. p is on the arena as drawn, turned `quarterTurns` quarter turns, so it is turned back
    first. */
export const whyNotAt = (step: Step, results: StepResult[], p: Point, quarterTurns: number): string | undefined =>
  step.whyNot?.(rot(p, (4 - quarterTurns) % 4), results);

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
