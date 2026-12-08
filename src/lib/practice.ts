// The rules of a Practice mechanic, as plain functions: build its pattern from a code, and answer
// a step with a click. The Practice page and its tests both use them.
import type { Boss, Drill, DrillKind, Point, Scene, SlotName, StepResult } from "../types";
import { rotOverlay } from "./geometry";
import { partyOf } from "./party";
import { random, withSeed } from "./random";
import { facingNext } from "./scene";
import { scoreClick } from "./scoring";

/** True when a new try at this drill can look different: random parts, a variant or a turn. */
export const canChange = (m: Drill): boolean => Boolean(m.random || m.variants || m.rotate);

/** A mechanic's pattern: its scene, and `quarterTurns`, how many quarter turns the arena is turned. */
export interface Pattern {
  scene: Scene;
  quarterTurns: number;
}

/** Each kind a mechanic can be, in order: one for most, several for a weapon mechanic (each
    weapon is a party stack, proteans or a light party stack). */
export function kindsOf(drill: Drill): readonly DrillKind[] {
  return typeof drill.kind === "string" ? [drill.kind] : drill.kind;
}

/** True when your slot's role plays this drill (Drill.roles). */
export const drillFor = (d: Drill, s: SlotName): boolean => !d.jobTypes || d.jobTypes.includes(partyOf(s).jobType);

/** Sorts drills or cards (anything with an order) in fight order: `list.sort(inFightOrder)`. */
export const inFightOrder = (a: Pick<Drill, "order">, b: Pick<Drill, "order">): number => a.order - b.order;

/** The drills your slot's role plays, in fight order. */
export const drillsFor = (drills: readonly Drill[], s: SlotName): Drill[] => drills.filter((d) => drillFor(d, s)).sort(inFightOrder);

/** Build a mechanic's pattern from its code. The code seeds every random choice, so the same code
    builds the same pattern: a link with a code opens the pattern it names. */
export function buildPattern(item: Drill, slot: SlotName, code: string): Pattern {
  return withSeed(code, () => {
    const v = item.variants ? item.variants[Math.floor(random() * item.variants.length)] : null;
    const quarterTurns = item.rotate ? Math.floor(random() * 4) : 0;
    return { scene: item.build(slot, v), quarterTurns };
  });
}

/** The status of a mechanic between clicks:
    - "ask": a step is asked, and the floor shows no answer for it.
    - "correct": the last spot was correct. It stays on the floor, and the next click answers the next step.
    - "incorrect": the last spot was incorrect. The mechanic waits for Next step.
    When every step is answered, the mechanic is done, whatever the status. */
export type StepStatus = "ask" | "correct" | "incorrect";

/** Answer the next step with a click at p, in arena units. Returns the result, or null when there
    is no step left to answer. scoreClick (lib/scoring.ts) scores it, as on every tab. */
export function answerStep(scene: Scene, quarterTurns: number, results: readonly StepResult[], p: Point): StepResult | null {
  const step = scene.steps[results.length];
  return step ? scoreClick(step, results, quarterTurns, p) : null;
}

/** The status after an answer: a correct spot stays on screen until the next click; an incorrect one waits
    for Next step; the last answer ends the mechanic. */
export const statusAfter = (scene: Scene, results: readonly StepResult[]): StepStatus =>
  results.length >= scene.steps.length ? "ask" : results[results.length - 1]?.correct ? "correct" : "incorrect";

/** The boss for the picture: where the scene puts him after n answers. While the next step is
    asked, he has already turned to face its weapon. */
export function bossFor(scene: Scene, quarterTurns: number, n: number, showLast: boolean): Boss | null {
  const boss = scene.bossByStep ? scene.bossByStep(n) : scene.boss ? rotOverlay(scene.boss, quarterTurns) : null;
  return boss && n > 0 && !showLast ? facingNext(scene, n, boss) : boss;
}
