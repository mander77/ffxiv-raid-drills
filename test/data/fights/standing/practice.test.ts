// Every fight, the test fight too: in Practice no two marks stand on top of each other, before and
// after each correct answer (the Learn pictures: pictures.test.tsx). Every arena draws each mark
// where its player stands, so such a pair would hide one mark under the other. When a fight fails
// it, fix its spots (with the owner), never the drawing. Watch's test is in test/standing.ts.

import { assert, describe, test } from "vitest";
import { arenaPieces } from "../../../../src/lib/arenaPieces";
import type { Point } from "../../../../src/types";
import { ENGINE_FIGHTS, MANY_FIGHTS_TIMEOUT } from "../../../fights";
import { correctResults, drillsWithParty, scenesOf } from "../../../party";
import { closestApart, HALF_MARK } from "../../../points";

describe.each(ENGINE_FIGHTS)("$id: in Practice no two marks stand on top of each other", (data) => {
  test("before and after each correct answer, for every drill, role and code", { timeout: MANY_FIGHTS_TIMEOUT }, () => {
    for (const d of drillsWithParty(data))
      for (const { sc, k, s: role, code } of scenesOf(data, d)) {
        const results = correctResults(sc);
        for (let n = 0; n <= results.length; n++) {
          // Every player mark Practice draws: the others, your start, and the marks the scene draws.
          const a = arenaPieces({
            scene: sc,
            quarterTurns: k,
            results: results.slice(0, n),
            showLast: n > 0,
            hint: false,
            sizes: data.arena,
          });
          const drawn = [
            ...a.base.marks,
            ...a.reveal.marks,
            ...a.cues.marks,
            ...(a.tetherMark ? [a.tetherMark] : []),
            ...(a.head ? [a.head.mark] : []),
          ];
          const marks: Point[] = [
            ...a.others.map(([, p]) => p),
            ...(a.myStart ? [a.myStart] : []),
            ...drawn.flatMap((o): Point[] => (o.t === "mark" ? [[o.x, o.y]] : [])),
          ];
          assert.isAtLeast(closestApart(marks), HALF_MARK, `${d.id} ${role} ${code}, after ${n} answers`);
        }
      }
  });
});
