// What a step reveals happens once you click: it must never be on the arena before that click, or
// it gives the answer away. That is the step's `reveal`, its `revealAt` (at the correct spot)
// and its `hits` (the attacks that go off on the click). While step i is asked, the arena draws
// the scene's `overlays` and the `cue` of every step up to i. This test checks, for every drill,
// each variant, both slots and a list of pattern codes, that none of those is one of step i's.

import { describe, expect, test } from "vitest";
import { DRILLS } from "../src/data/fights/m11s/drills";
import { stepZone, zoneCenter } from "../src/geometry";
import { buildPattern } from "../src/lib/practice";
import { READY_SLOTS } from "../src/party";
import type { Drill, Overlay, SlotName, StepResult } from "../src/types";

const SLOTS = READY_SLOTS;
/** Pattern codes that reach every variant and many random parts (the same as test/answers.test.ts). */
const CODES =
  "2222 2345 3K7Q 4ZZ9 5MPA 6BXR 7HJW 8C3T 9DLE AF4N BG5U CQ6V DR7X ES8Y FT9Z GU2B HV3C JW4D KX5F LY6G MZ7H NA8J PB9K QC2L RD3M SE4N TF5P UG6Q VH7R WJ8S".split(
    " ",
  );

/** One piece, as text, so two pieces with the same values compare equal. */
const keyOf = (o: Overlay): string => JSON.stringify(o);

/** Each piece that a step reveals on the click, and is already on the arena while the step is asked. */
function shownEarly(drill: Drill, slot: SlotName, code: string): string[] {
  const { scene } = buildPattern(drill, slot, code);
  const results: StepResult[] = [];
  const found: string[] = [];
  scene.steps.forEach((step, i) => {
    const zone = stepZone(step, results);
    if (!zone) throw new Error(`${drill.id} step ${i + 1} has no zone`);
    const p = step.stand ?? zoneCenter(zone);
    const before = new Set([...scene.overlays, ...scene.steps.slice(0, i + 1).flatMap((st) => st.cue ?? [])].map(keyOf));
    const revealed = new Map([...(step.reveal ?? []), ...(step.revealAt?.(p) ?? []), ...(step.hits ?? [])].map((o) => [keyOf(o), o]));
    for (const [key, o] of revealed)
      if (before.has(key)) found.push(`${drill.id}, ${slot}, code ${code}, step ${i + 1}: ${o.t} shows before the click`);
    results.push({ p, ok: true, z: zone, drop: step.drop ? p : null });
  });
  return found;
}

describe("nothing a step reveals is on the arena before you click", () => {
  for (const drill of DRILLS) {
    test(drill.id, () => {
      expect([...new Set(SLOTS.flatMap((s) => CODES.flatMap((c) => shownEarly(drill, s, c))))]).toEqual([]);
    });
  }

  test("a reveal drawn early as a cue fails, with a clear message", () => {
    const drill = DRILLS.find((d) => d.id === "m-meteor-2");
    if (!drill) throw new Error("missing drill m-meteor-2");
    // The bug this test guards against: the drop's reveal also drawn as its cue.
    const early: Drill = {
      ...drill,
      build: (s, v) => {
        const sc = drill.build(s, v);
        return {
          ...sc,
          steps: sc.steps.map((st, i) => (i === 1 ? { ...st, cue: [...(st.cue ?? []), ...(st.reveal ?? []).slice(0, 1)] } : st)),
        };
      },
    };
    expect(shownEarly(early, "H1", "2222")).toEqual(["m-meteor-2, H1, code 2222, step 2: band shows before the click"]);
  });
});
