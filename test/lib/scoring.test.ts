// Practice and Pressure score a click the same way. The same click goes through Practice's
// answerStep and Pressure's answerFightStep, on the same scene, turn and earlier answers, and
// both must give the same result: correct or incorrect, the zone, the drop and the reason.
// It runs every Practice drill and variant for every slot that plays it, and a full fight for
// every value of every pick, at a grid of clicks over the arena and at the middle of the
// correct zone.
import { assert, expect, test } from "vitest";
import { M11S } from "../../src/data/fights/m11s";
import { DRILLS } from "../../src/data/fights/m11s/drills";
import { RANDOM } from "../../src/data/fights/m11s/fight";
import { answerFightStep, type FightState, newFightState } from "../../src/lib/fight";
import { rotZone, stepZone, zoneCenter } from "../../src/lib/geometry";
import { READY_SLOTS } from "../../src/lib/party";
import { answerStep, buildPattern, changes } from "../../src/lib/practice";
import type { Point, SlotName, StepResult } from "../../src/types";
import { CODES } from "../codes";
import { buildFight, MANY_FIGHTS_TIMEOUT } from "../m11s";
import { FIGHT_CASES } from "../m11sCodes";
import { slotsOf } from "../slots";

/** Clicks over the whole arena, and one outside it. */
const GRID: readonly Point[] = [...[20, 50, 80].flatMap((x) => [20, 50, 80].map((y): Point => [x, y])), [-50, -50]];

/** A result as the test compares it. A rule zone holds a function that each answer builds anew,
    so the zone is compared by its data (JSON leaves the function out). */
const scoreOf = (r: StepResult | null) => r && { ...r, z: JSON.stringify(r.z) };

/** Pressure's answer to a click at p (null: the correct spot) on step results.length of
    mechanic si. Each click starts from a fresh copy of the answers. */
function viaFight(s: FightState, si: number, results: readonly StepResult[], p: Point | null): ReturnType<typeof scoreOf> {
  s.results[si] = [...results];
  if (!answerFightStep(s, si, p)) return null;
  const { missed, ...r } = s.results[si][results.length];
  assert.isFalse(missed, "a click is never a step you were too slow for");
  return scoreOf(r);
}

/** Answers every step of mechanic si, each with every click of GRID and the zone's middle,
    through both paths, and checks that they agree. It moves on with Practice's answer at the
    middle. The state is in Watch the Correct Moves, where an answer keeps no clicks and no route. */
function checkSeg(s: FightState, si: number, name: string): void {
  const { scene, quarterTurns } = s.fight.segs[si];
  const results: StepResult[] = [];
  for (let j = 0; j < scene.steps.length; j++) {
    const base = stepZone(scene.steps[j], results);
    if (!base) throw new Error(`${name} step ${j + 1}: no zone`);
    const middle = zoneCenter(rotZone(base, quarterTurns));
    for (const p of [middle, ...GRID])
      expect(viaFight(s, si, results, p), `${name} step ${j + 1} at ${p}`).toEqual(scoreOf(answerStep(scene, quarterTurns, results, p)));
    const r = answerStep(scene, quarterTurns, results, middle);
    if (!r) throw new Error(`${name} step ${j + 1}: no answer`);
    // Watch the Correct Moves answers with the zone's middle.
    expect(viaFight(s, si, results, null), `${name} step ${j + 1}, the correct spot`).toEqual(scoreOf(r));
    results.push(r);
  }
  assert.isNull(answerStep(scene, quarterTurns, results, [50, 50]), `${name}: Practice has nothing left to answer`);
  assert.isNull(viaFight(s, si, results, [50, 50]), `${name}: Pressure has nothing left to answer`);
}

test("Practice and Pressure score every click of every drill and variant the same", { timeout: MANY_FIGHTS_TIMEOUT }, () => {
  const states = new Map<SlotName, FightState>();
  for (const drill of DRILLS)
    for (const slot of slotsOf(M11S, drill.id)) {
      const s = states.get(slot) ?? newFightState("watch", buildFight(slot, CODES[0]));
      states.set(slot, s);
      // A drill with no random part, variant or turn builds the same pattern from every code.
      for (const code of changes(drill) ? CODES : CODES.slice(0, 1)) {
        const { scene, quarterTurns } = buildPattern(drill, slot, code);
        // The fight with the drill's pattern as its only mechanic. Answering reads only its segments.
        s.fight = { ...s.fight, segs: [{ ...s.fight.segs[0], scene, quarterTurns }] };
        s.results = [[]];
        checkSeg(s, 0, `${drill.id}, ${slot}, code ${code}`);
      }
    }
});

test("Practice and Pressure score every click of a full fight for every pick the same", { timeout: MANY_FIGHTS_TIMEOUT }, () => {
  for (const slot of READY_SLOTS)
    for (const c of FIGHT_CASES.filter((x) => x.choices !== RANDOM)) {
      const s = newFightState("watch", buildFight(slot, c.code, c.choices));
      s.fight.segs.forEach((seg, si) => {
        checkSeg(s, si, `${slot}, code ${c.code}, ${seg.title}`);
      });
    }
});
