// Every correct answer against the attacks around it. For every drill of every fight, each
// variant, every slot that plays it and the fight's pattern codes, the test answers each step with
// its correct spot and checks that the spot is outside every attack that goes off at that step,
// and outside every dropped puddle still on the floor (problemsIn in test/safety.ts). The attack
// sizes come from BossMod (each fight's attacks.ts), so this test does for positions what a
// fight's sources.test.ts does for times.

import { describe, expect, test } from "vitest";
import { FIGHTS } from "../../../src/data/fights";
import { codesOf } from "../../codes";
import { MANY_FIGHTS_TIMEOUT } from "../../m11s";
import { message, type Problem, problemsIn } from "../../safety";
import { slotsOf } from "../../slots";

/** A correct answer that stands in an attack on purpose, with the reason. Empty today: a new
    failure goes to the owner first, and is listed here (with the question) only until they answer. */
const KNOWN: readonly { fight: string; drill: string; step: number; attack: string; why: string }[] = [];

const matches = (k: (typeof KNOWN)[number], fight: string, p: Problem): boolean =>
  k.fight === fight && k.drill === p.drill && k.step === p.step && p.attack.startsWith(k.attack);

describe.each(FIGHTS)("$id: no correct answer stands in an attack", (fight) => {
  const codes = codesOf(fight);
  const known = KNOWN.filter((k) => k.fight === fight.id);

  test.each(fight.drills.map((d) => [d.id, d] as const))("%s", (_id, drill) => {
    const found = slotsOf(fight, drill.id).flatMap((s) => codes.flatMap((c) => problemsIn(fight, drill, s, c)));
    expect(found.filter((p) => !known.some((k) => matches(k, fight.id, p))).map(message)).toEqual([]);
  });

  test("each known case still happens, so the list stays true", { timeout: MANY_FIGHTS_TIMEOUT }, () => {
    // With no known case there is nothing to look for, and building every pattern takes seconds.
    if (known.length === 0) return;
    const all = fight.drills.flatMap((d) => slotsOf(fight, d.id).flatMap((s) => codes.flatMap((c) => problemsIn(fight, d, s, c))));
    for (const k of known)
      expect(
        all.some((p) => matches(k, fight.id, p)),
        k.why,
      ).toBe(true);
  });
});
