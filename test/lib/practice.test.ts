// Practice's rules: your drills, a pattern from its code, and the answers step by step. They run on
// every fight and on the made-up test fight; M11S's own cases are in
// test/data/fights/m11s/practice.test.ts.
import { assert, describe, test } from "vitest";
import { inZone, rotZone, zoneCenter } from "../../src/lib/geometry";
import { partyOf, READY_ROLES } from "../../src/lib/party";
import { answerStep, buildPattern, drillsFor, everyKindOf, kindsOf, soakedByOf, soakOf, statusAfter } from "../../src/lib/practice";
import { practiceDrill } from "../../src/lib/reference";
import { stepZone } from "../../src/lib/scoring";
import type { Drill, Point, Role, Scene, StepResult } from "../../src/types";
import { ENGINE_FIGHTS } from "../fights";
import { TEST_FIGHT } from "../fixtures/testFight";
import { rolesOf } from "../roles";

/** The middle of the correct area of the next step, which is always inside it. */
function correctSpot(pattern: ReturnType<typeof buildPattern>, results: StepResult[]): Point {
  const base = stepZone(pattern.scene.steps[results.length], results);
  if (!base) throw new Error("no zone");
  return zoneCenter(rotZone(base, pattern.quarterTurns));
}

test("on the test fight, a tank's drills add the tank buster, and all come in fight order", () => {
  // Written by hand: the test fight lists its dodge after its buster, out of fight order.
  const ids = (role: Role): string[] => drillsFor(TEST_FIGHT.drills, role).map((d) => d.id);
  assert.deepEqual(ids("MT"), ["t-spread", "t-look", "t-split", "t-split-stack", "t-dodge", "t-buster"]);
  assert.deepEqual(ids("H1"), ["t-spread", "t-look", "t-split", "t-split-stack", "t-dodge"]);
  assert.deepEqual(ids("R2"), ids("H1"));
});

describe.each(ENGINE_FIGHTS)("$id", (fight) => {
  test("your drills are the ones your job type plays, in fight order", () => {
    for (const role of READY_ROLES) {
      const mine = drillsFor(fight.drills, role);
      const jobType = partyOf(role).jobType;
      // Read from each drill's own list of job types (none: every job type plays it).
      const plays = (d: Drill): boolean => d.jobTypes === undefined || d.jobTypes.includes(jobType);
      for (const d of mine) assert.isTrue(plays(d), `${role} gets ${d.id}, which ${jobType} does not play`);
      for (const d of fight.drills.filter((x) => !mine.includes(x))) assert.isFalse(plays(d), `${role} misses ${d.id}`);
      assert.isNotEmpty(mine, role);
      for (let i = 1; i < mine.length; i++) assert.isAtMost(mine[i - 1].order, mine[i].order, `${role}: fight order`);
    }
  });

  test("the same code builds the same pattern", () => {
    for (const m of fight.drills) {
      const role = rolesOf(fight, m.id)[0];
      const a = buildPattern(m, role, "AB23");
      const b = buildPattern(m, role, "AB23");
      assert.equal(a.quarterTurns, b.quarterTurns, m.id);
      assert.equal(JSON.stringify(a.scene.overlays), JSON.stringify(b.scene.overlays), m.id);
    }
  });

  test("every mechanic can be answered correct, step by step, and then it is done", () => {
    for (const m of fight.drills) {
      const pattern = buildPattern(m, rolesOf(fight, m.id)[0], "K7Q2");
      const results: StepResult[] = [];
      for (let i = 0; i < pattern.scene.steps.length; i++) {
        const r = answerStep(pattern.scene, pattern.quarterTurns, results, correctSpot(pattern, results));
        if (!r) throw new Error(`${m.id} step ${i + 1}: no answer`);
        assert.isTrue(r.correct, `${m.id} step ${i + 1}`);
        results.push(r);
        assert.equal(statusAfter(pattern.scene, results), i < pattern.scene.steps.length - 1 ? "correct" : "ask");
      }
      assert.isNull(answerStep(pattern.scene, pattern.quarterTurns, results, [50, 50]), `${m.id}: nothing left to answer`);
    }
  });

  test("in the first mechanic that drops a puddle, a missed puddle waits for Next step and drops in the correct area", () => {
    const m = fight.drills.find((x) => x.build(rolesOf(fight, x.id)[0], x.variants?.[0] ?? null).steps.some((s) => s.drop));
    if (!m) throw new Error("no mechanic drops a puddle");
    const pattern = buildPattern(m, rolesOf(fight, m.id)[0], "K7Q2");
    const results: StepResult[] = [];
    // Answer correct until the first step that drops a puddle, then miss it.
    while (!pattern.scene.steps[results.length].drop) {
      const r = answerStep(pattern.scene, pattern.quarterTurns, results, correctSpot(pattern, results));
      if (r) results.push(r);
    }
    const incorrect = answerStep(pattern.scene, pattern.quarterTurns, results, [-50, -50]);
    if (!incorrect?.drop) throw new Error("no puddle");
    assert.isFalse(incorrect.correct);
    assert.isTrue(inZone(incorrect.drop, incorrect.zone), "the puddle goes where it should have gone");
    assert.equal(
      statusAfter(pattern.scene, [...results, incorrect]),
      results.length + 1 < pattern.scene.steps.length ? "incorrect" : "ask",
    );
  });
});

test("an incorrect spot waits for Next step, and its puddle drops in the correct area", () => {
  const scene: Scene = {
    setup: ["The boss drops puddles."],
    rule: ["Drop the puddle south."],
    boss: { x: 50, y: 50, f: 0 },
    overlays: [],
    steps: [
      { question: "Click your start.", zone: { c: [50, 20], r: 10 }, answer: ["North."] },
      { question: "Where do you drop the puddle?", zone: { c: [50, 80], r: 10 }, answer: ["South."], drop: { r: 5, life: 3 } },
      { question: "Click your end.", zone: { c: [20, 50], r: 10 }, answer: ["West."] },
    ],
  };
  const first = answerStep(scene, 0, [], [50, 20]);
  if (!first) throw new Error("no answer");
  assert.isTrue(first.correct);
  assert.isNull(first.drop, "a step with no puddle drops none");
  const incorrect = answerStep(scene, 0, [first], [-50, -50]);
  if (!incorrect?.drop) throw new Error("no puddle");
  assert.isFalse(incorrect.correct);
  assert.isTrue(inZone(incorrect.drop, incorrect.zone), "the puddle goes where it should have gone");
  assert.equal(statusAfter(scene, [first, incorrect]), "incorrect");
});

test("a drill with one kind has that kind; one that can end in more ways has each", () => {
  assert.deepEqual(kindsOf(practiceDrill(TEST_FIGHT, "t-spread"), "H1"), ["spread"]);
  assert.deepEqual(kindsOf(practiceDrill(TEST_FIGHT, "t-look"), "H1"), ["later", "bait", "stack"]);
});

test("a job type whose own move is another kind sees its own kind; the others see the mechanic's", () => {
  const spread = practiceDrill(TEST_FIGHT, "t-spread");
  assert.deepEqual(kindsOf(spread, "MT"), ["sharedTankBuster"]);
  assert.deepEqual(kindsOf(spread, "OT"), ["sharedTankBuster"]);
  for (const role of ["H1", "M2", "R1"] as const) assert.deepEqual(kindsOf(spread, role), ["spread"]);
  // The styles page lists the mechanic under each kind it shows anyone.
  assert.deepEqual(everyKindOf(spread), ["spread", "sharedTankBuster"]);
  assert.deepEqual(everyKindOf(practiceDrill(TEST_FIGHT, "t-look")), ["later", "bait", "stack"]);
});

test("a tower's soak is the job type's own, when it has one", () => {
  const towers: Drill = {
    ...practiceDrill(TEST_FIGHT, "t-spread"),
    kind: "tower",
    soak: 2,
    kindFor: { Tank: { kind: "roleTower", soakedBy: "Tank", soak: 1 } },
  };
  assert.equal(soakOf(towers, "H1"), 2);
  assert.equal(soakOf(towers, "MT"), 1);
  assert.deepEqual(kindsOf(towers, "MT"), ["roleTower"]);
  // A role tower names the job type that soaks it, for that job type only.
  assert.equal(soakedByOf(towers, "MT"), "Tank");
  assert.equal(soakedByOf(towers, "H1"), undefined);
  assert.equal(soakedByOf({ ...towers, soakedBy: "Healer" }, "H1"), "Healer");
  // A job type's own kind with no soak keeps the mechanic's.
  assert.equal(soakOf({ ...towers, kindFor: { Tank: { kind: "tower" } } }, "MT"), 2);
});
