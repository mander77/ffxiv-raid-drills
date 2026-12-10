// The fight review's whole-area check. test/data/fights/answers.test.ts checks only the center (or `stand`
// point) of each correct area. This check samples every point of each area, half a unit apart,
// and lists the steps where a point that counts as correct stands in an attack of its step.
//
// It is not one of the site's tests. To run it, copy it into test/ of a review worktree, run
//   FIGHT=<id> npx vitest run test/zone-sweep.test.ts
// read the list in the failure message, then delete the copy. FIGHT defaults to the first fight.
// Its imports start at src/ ("@/"), so they work in test/, and `npm run typecheck` checks this
// file where it is kept. A hit is decided by isAttack and attackHits (src/lib/geometry.ts), as
// in the answers test.
//
// What it covers: every Practice drill, and every scene of the full fight for every
// value of every pick, so a mechanic that only the full fight plays is checked too. What it
// leaves out: puddles dropped at earlier steps (test/data/fights/answers.test.ts times those), and
// look-ahead steps (you do not stand there).
import { expect, test } from "vitest";
import { FIGHTS, fightById, loadFight } from "@/data/fights";
import { attackHits, inZone, isAttack, stepZone, zoneCenter } from "@/lib/geometry";
import { READY_ROLES } from "@/lib/party";
import { buildPattern, drillFor } from "@/lib/practice";
import type { Point, Role, Scene, StepResult } from "@/types";

// The catalogue entry has only the fight's names: its data loads on its own.
const fight = await loadFight(fightById(process.env.FIGHT) ?? FIGHTS[0]);
const ROLES = READY_ROLES;
const CODES = "2222 2345 3K7Q 4ZZ9 5MPA 6BXR 7HJW 8C3T 9DLE AF4N".split(" ");
/** How far apart the sampled points are, in arena units. */
const GRID = 0.5;

/** The worst case of each step, over both roles and every code: how many sampled points of its
    area are in an attack, and which roles it happens for. */
type Worst = Map<string, { bad: number; total: number; example: Point; attack: string; roles: Set<Role> }>;

/** Answers each step of a scene with its correct spot, and samples each step's whole area. */
function sweep(role: Role, where: string, scene: Scene, worst: Worst): void {
  const floor = scene.overlays.filter((o) => o.t === "puddle");
  const results: StepResult[] = [];
  scene.steps.forEach((step, i) => {
    const zone = stepZone(step, results);
    if (!zone) return;
    const attacks = [...(step.hits ?? [...(step.reveal ?? []), ...(step.cue ?? [])]).filter(isAttack), ...floor];
    if (!step.lookAhead && attacks.length) {
      let bad = 0;
      let total = 0;
      let example: Point = [0, 0];
      let attack = "";
      for (let x = -10; x <= 110; x += GRID)
        for (let y = 0; y <= 100; y += GRID) {
          const p: Point = [x, y];
          if (!inZone(p, zone)) continue;
          total++;
          const hit = attacks.find((o) => attackHits(o, p));
          if (hit) {
            bad++;
            example = p;
            attack = hit.t;
          }
        }
      // The question can name the pattern ("The stack went off"), so the key leaves it out.
      const key = `${where}, step ${i + 1}`;
      const prev = worst.get(key);
      if (bad && (!prev || bad / total > prev.bad / prev.total))
        worst.set(key, { bad, total, example, attack, roles: new Set([...(prev?.roles ?? []), role]) });
      else if (bad && prev) prev.roles.add(role);
    }
    const p = step.stand ?? zoneCenter(zone);
    results.push({ spot: p, correct: true, zone, drop: step.drop ? p : null });
  });
}

test(`every point of each correct area in ${fight.id} is out of its step's attacks`, () => {
  const worst: Worst = new Map();
  for (const role of ROLES)
    for (const code of CODES) {
      for (const drill of fight.drills.filter((d) => drillFor(d, role)))
        sweep(role, `Practice ${drill.id}`, buildPattern(drill, role, code).scene, worst);
      for (const seg of fight.fullFight.build(role, code, fight.fullFight.random).segs)
        sweep(role, `Full fight "${seg.title}"`, seg.scene, worst);
    }
  // Every value of every pick, so a pattern that random codes rarely build is checked too.
  for (const role of ROLES)
    for (const row of fight.fullFight.rows)
      for (const [value] of row.options)
        for (const code of CODES.slice(0, 3))
          for (const seg of fight.fullFight.build(role, code, { ...fight.fullFight.random, [row.key]: value }).segs)
            sweep(role, `Full fight "${seg.title}"`, seg.scene, worst);
  const found = [...worst]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(
      ([key, w]) =>
        `${key} (${[...w.roles].join(", ")}): ${w.bad} of ${w.total} points in an attack (${w.attack}), for example (${w.example.join(", ")})`,
    );
  expect(found).toEqual([]);
  // It builds every pattern and samples every area, so it runs longer than a unit test.
}, 600_000);
