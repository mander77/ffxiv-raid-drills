import { assert, describe, test } from "vitest";
import { arenaPieces } from "../../src/lib/arenaPieces";
import { dist, rotZone, stepZone, zoneCenter } from "../../src/lib/geometry";
import { answerStep, bossFor, buildPattern } from "../../src/lib/practice";
import { SPREAD_MAX } from "../../src/lib/spreadMarks";
import type { Boss, Role, Scene, StepResult, Zone } from "../../src/types";
import { ENGINE_FIGHTS } from "../fights";
import { closestApart, HALF_MARK } from "../points";
import { rolesOf } from "../roles";

/** Every answer of a mechanic, each correct, in order. */
function correctAnswers(pattern: ReturnType<typeof buildPattern>): StepResult[] {
  const results: StepResult[] = [];
  for (const _ of pattern.scene.steps) {
    const base = stepZone(pattern.scene.steps[results.length], results);
    if (!base) break;
    const r = answerStep(pattern.scene, pattern.quarterTurns, results, zoneCenter(rotZone(base, pattern.quarterTurns)));
    if (!r) break;
    results.push(r);
  }
  return results;
}

const CLOCK_BOSS: Boss = { x: 50, y: 40, f: 0 };

/** A scene whose first step asks which way the boss faces (north), with the party at rest. */
const facingScene = (role: Role, facing = true): Scene => ({
  setup: ["The boss faces a way."],
  rule: ["Go where he faces."],
  boss: { x: 50, y: 50, f: 0 },
  overlays: [],
  party: { role },
  steps: [
    { question: "Where does he face?", answer: ["North."], zone: { c: [50, 15], r: 8 }, facing },
    { question: "Then where?", answer: ["South."], zone: { c: [50, 85], r: 8 } },
  ],
});

describe.each(ENGINE_FIGHTS)("$id", (fight) => {
  test("Practice draws the party, your start and the boss from your answers", () => {
    for (const m of fight.drills) {
      const role = rolesOf(fight, m.id)[0];
      const pattern = buildPattern(m, role, "K7Q2");
      const { scene, quarterTurns } = pattern;
      const before = arenaPieces({ scene, quarterTurns, results: [], showLast: false, hint: false, sizes: fight.arena });
      assert.deepEqual(before.boss, bossFor(scene, quarterTurns, 0, false), m.id);
      assert.isFalse(before.done, m.id);
      if (scene.party) assert.lengthOf(before.others, 7, `${m.id}: the seven others`);
      const results = correctAnswers(pattern);
      const after = arenaPieces({ scene, quarterTurns, results, showLast: true, hint: false, sizes: fight.arena });
      assert.equal(after.done, results.length === scene.steps.length, m.id);
      assert.isNull(after.myStart, `${m.id}: no start mark once you clicked`);
      assert.deepEqual(after.last?.result, results.at(-1), m.id);
    }
  });

  test("on the fight clock, the clock places the boss and the fight screen draws the party", () => {
    for (const m of fight.drills) {
      const { scene, quarterTurns } = buildPattern(m, rolesOf(fight, m.id)[0], "K7Q2");
      for (const boss of [CLOCK_BOSS, null]) {
        const a = arenaPieces({ scene, quarterTurns, results: [], showLast: false, hint: false, sizes: fight.arena, clock: { boss } });
        assert.deepEqual(a.boss, boss, m.id);
        assert.isEmpty(a.others, m.id);
        assert.isEmpty(a.otherTethers, m.id);
        assert.isEmpty(a.taken, m.id);
        assert.isNull(a.myStart, m.id);
        assert.isUndefined(a.yourTether, m.id);
      }
    }
  });

  test("Show me gives the step asked's correct area, turned with the pattern", () => {
    for (const m of fight.drills) {
      const { scene, quarterTurns } = buildPattern(m, rolesOf(fight, m.id)[0], "K7Q2");
      const base = stepZone(scene.steps[0], []);
      const a = arenaPieces({ scene, quarterTurns, results: [], showLast: false, hint: true, sizes: fight.arena });
      if (!base) continue;
      // A rule zone's rule is a new function each time it turns, so only its drawn parts compare.
      const drawn = (z: Zone | undefined) => (z && "fn" in z ? { ...z, fn: null } : z);
      assert.deepEqual(drawn(a.hint?.zone), drawn(rotZone(base, quarterTurns)), m.id);
      assert.equal(a.hint?.step, scene.steps[0], m.id);
    }
  });

  test("while a step asks about the boss's facing, the tanks resting in front of him fade, and only then", () => {
    const facedFor = (role: Role, results: StepResult[] = [], facing = true): Role[] => [
      ...arenaPieces({ scene: facingScene(role, facing), quarterTurns: 0, results, showLast: false, hint: false, sizes: fight.arena })
        .faded,
    ];
    assert.sameMembers(facedFor("H1"), ["MT", "OT"], "the tanks rest over his arrow");
    assert.sameMembers(facedFor("MT"), ["MT", "OT"], "your own start fades too");
    assert.isEmpty(facedFor("H1", [], false), "a step about something else");
    const answered: StepResult = { spot: [50, 15], correct: true, zone: { c: [50, 15], r: 8 }, drop: null };
    assert.isEmpty(facedFor("H1", [answered]), "once it is answered");
  });

  test("on the fight clock, a puddle fades once the clock says it went off", () => {
    for (const m of fight.drills) {
      const pattern = buildPattern(m, rolesOf(fight, m.id)[0], "K7Q2");
      const { scene, quarterTurns } = pattern;
      const results = correctAnswers(pattern);
      const input = { scene, quarterTurns, results, showLast: true, hint: false, sizes: fight.arena };
      const puddles = (clock?: { boss: Boss | null; wentOff: (i: number) => boolean }) =>
        arenaPieces({ ...input, ...(clock ? { clock } : {}) }).drops.flatMap((d) => ("leave" in d ? [] : [d]));
      for (const d of puddles({ boss: null, wentOff: () => true })) assert.isTrue(d.fading, `${m.id} ${d.step}`);
      for (const d of puddles({ boss: null, wentOff: () => false })) assert.isFalse(d.fading, `${m.id} ${d.step}`);
    }
  });
});

test("a spawn group with no weapon gets its order number, by its piece and not its name tag", () => {
  const scene: Scene = {
    setup: [],
    rule: [],
    steps: [],
    overlays: [
      { t: "tag", spawn: 0, x: 50, y: 10, text: "TOWER" },
      { t: "tower", spawn: 0, x: 50, y: 20 },
    ],
    spawning: { play: true },
  };
  const a = arenaPieces({ scene, quarterTurns: 0, results: [], showLast: false, hint: false, sizes: ENGINE_FIGHTS[0].arena });
  assert.lengthOf(a.spawns, 1);
  // The order number goes in from the tower toward the arena center.
  const order = a.spawns[0].order;
  assert.isDefined(order);
  assert.equal(order?.[0], 50);
  assert.isAbove(order?.[1] ?? 0, 20);
});

test("Practice: players who start on one spot are drawn a little apart, around your mark", () => {
  const spot: [number, number] = [50, 33];
  const scene: Scene = {
    ...facingScene("H1", false),
    party: { role: "H1", start: { MT: spot, OT: spot, H1: spot, H2: spot, M1: spot, M2: spot, R1: spot, R2: spot } },
  };
  const drawn = arenaPieces({ scene, quarterTurns: 0, results: [], showLast: false, hint: false, sizes: ENGINE_FIGHTS[0].arena });
  assert.deepEqual(drawn.myStart, spot, "your mark stays on the spot");
  const marks = [spot, ...drawn.others.map(([, p]) => p)];
  assert.isAtLeast(closestApart(marks), HALF_MARK, "every mark shows");
  for (const [, p] of drawn.others) assert.isAtMost(dist(p, spot), SPREAD_MAX + 1e-9, "near the spot they share");
});
