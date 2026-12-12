// M11S's own cases of the answer check: test/data/fights/answers.test.ts checks every drill of
// every fight at a zone's center. Here, a broken M11S drill fails it with a clear message, and the
// areas that sit close to two attacks are checked at every point, not only at their center.

import { describe, expect, test } from "vitest";
import { M11S } from "../../../../src/data/fights/m11s";
import { ATOMIC_PUDDLE } from "../../../../src/data/fights/m11s/attacks";
import { drillById } from "../../../../src/data/fights/m11s/drills";
import { ECL_SOAK_R } from "../../../../src/data/fights/m11s/mechanics/ecliptic";
import { FIRST_PUDDLE } from "../../../../src/data/fights/m11s/mechanics/void";
import { dist, attackHits as hits, inZone, isAttack, zoneCenter } from "../../../../src/lib/geometry";
import { READY_ROLES } from "../../../../src/lib/party";
import { buildPattern } from "../../../../src/lib/practice";
import { withSeed } from "../../../../src/lib/random";
import { attacksOf, stepZone } from "../../../../src/lib/scoring";
import type { Point, StepResult } from "../../../../src/types";
import { CODES } from "../../../codes";
import { MANY_FIGHTS_TIMEOUT } from "../../../fights";
import { rolesOf } from "../../../roles";
import { message, moved, nameOf, problemsIn } from "../../../safety";

describe("no correct answer stands in an attack", () => {
  test("a correct spot moved into an attack fails, with a clear message", () => {
    // Raw Steel Trophy, scythe: the party's stack moved into the MT's cone, at 317 degrees.
    expect(problemsIn(M11S, moved(drillById("m-raw-scythe"), 1, [38, 30]), "H1", "2222").map(message)).toEqual([
      "m-raw-scythe, H1, code 2222, step 1: the correct spot is in poly from (50.0, 50.0)",
    ]);
  });

  test("every point of a scythe area is out of the donut and the other players' cones", { timeout: MANY_FIGHTS_TIMEOUT }, () => {
    // The check of every drill looks only at a zone's center. A scythe area is close to two
    // attacks (the donut's inner edge, the next protean cone), so here every point of it counts.
    let checked = 0;
    for (const id of ["m-assault", "m-void", "m-ultimate"]) {
      const drill = drillById(id);
      for (const role of rolesOf(M11S, id))
        for (const code of CODES) {
          const { scene } = buildPattern(drill, role, code);
          scene.steps.forEach((step, i) => {
            if (!step.answer[0].startsWith("Scythe") || !step.zone) return;
            const zone = step.zone;
            for (let x = 0; x <= 100; x += 0.5)
              for (let y = 0; y <= 100; y += 0.5) {
                const p: Point = [x, y];
                if (!inZone(p, zone)) continue;
                checked++;
                const hit = attacksOf(step).find((o) => hits(o, p));
                expect(hit && nameOf(hit), `${id}, ${role}, code ${code}, step ${i + 1}: (${x}, ${y}) counts as correct`).toBeUndefined();
              }
          });
        }
    }
    expect(checked).toBeGreaterThan(1000);
  });

  test("every point of a Four-way Fireball area is out of the fire and the other Line Stacks", () => {
    // Near the boss the four lines overlap, and the fire puddles on the floor reach the intercards.
    const drill = drillById("m-ecl-four");
    let checked = 0;
    for (const role of READY_ROLES)
      for (const code of CODES) {
        const { scene } = buildPattern(drill, role, code);
        const step = scene.steps[0];
        const attacks = [...attacksOf(step), ...scene.overlays.filter(isAttack)];
        for (let x = 0; x <= 100; x += 0.5)
          for (let y = 0; y <= 100; y += 0.5) {
            const p: Point = [x, y];
            if (!step.zone || !inZone(p, step.zone)) continue;
            checked++;
            const hit = attacks.find((o) => hits(o, p));
            expect(hit && nameOf(hit), `${role}, code ${code}: (${x}, ${y}) counts as correct`).toBeUndefined();
          }
      }
    expect(checked).toBeGreaterThan(1000);
  });

  test("an inner Ecliptic puddle never reaches the middle of a tower", () => {
    // Where the healer or ranged soaks a two-player tower, dead center: no fire may cover it.
    const drill = drillById("m-ecl-start");
    let checked = 0;
    for (const variant of ["north", "south"]) {
      const scene = drill.build("H1", variant);
      const towers = scene.steps.flatMap((st) => st.cue ?? []).filter((o) => o.t === "tower");
      expect(towers).toHaveLength(4);
      const results: StepResult[] = [];
      for (const step of scene.steps) {
        const zone = stepZone(step, results);
        if (!zone) throw new Error(`m-ecl-start has a step with no zone`);
        if (step.zoneFrom)
          for (let x = 0; x <= 100; x += 0.5)
            for (let y = 0; y <= 100; y += 0.5) {
              const p: Point = [x, y];
              if (!inZone(p, zone)) continue;
              checked++;
              const near = towers.find((o) => dist(p, [o.x, o.y]) < ECL_SOAK_R + ATOMIC_PUDDLE.r);
              expect(near && nameOf(near), `${variant} wall: a puddle at (${x}, ${y}) counts as correct`).toBeUndefined();
            }
        const p = step.stand ?? zoneCenter(zone);
        results.push({ spot: p, correct: true, zone, drop: step.drop ? p : null });
      }
    }
    expect(checked).toBeGreaterThan(100);
  });

  test("the whole Ecliptic wait spot and every tether corner are clear of the lines that must miss you", () => {
    // Every point of the green area counts as correct, not only its center.
    const steps = [
      ...(["north", "south"] as const).flatMap((v) => {
        const sc = withSeed("ECL-WAIT", () => drillById("m-ecl-start").build("H1", v));
        return [sc.steps[sc.steps.length - 1]];
      }),
      ...CODES.slice(0, 8).map((code) => {
        const sc = withSeed(code, () => drillById("m-ecl-towers").build("H2", null));
        return sc.steps[sc.steps.length - 1];
      }),
    ];
    let checked = 0;
    for (const step of steps) {
      const zone = stepZone(step, []);
      if (!zone) throw new Error("no zone");
      const lines = attacksOf(step);
      expect(lines.length).toBeGreaterThanOrEqual(3);
      for (let x = 0; x <= 100; x += 0.5)
        for (let y = 0; y <= 100; y += 0.5) {
          const q: Point = [x, y];
          if (!inZone(q, zone)) continue;
          checked++;
          const line = lines.find((o) => hits(o, q));
          expect(line && nameOf(line), `${step.question}: (${x}, ${y}) counts as correct`).toBeUndefined();
        }
    }
    expect(checked).toBeGreaterThan(100);
  });

  test("a puddle dropped on the last one fails", () => {
    // Void Stardust: the second puddle (step 3) dropped on the first, which is still on the floor.
    const found = problemsIn(M11S, moved(drillById("m-void"), 3, FIRST_PUDDLE), "H1", "2222").map(message);
    expect(found.join("\n")).toMatch(/^m-void \(\w+\), H1, code 2222, step 3: the correct spot is in puddle r 15 at \(50\.0, 33\.0\)$/m);
  });
});
