// The one rule that scores a click (scoreClick), the zone it reads (askedZone, stepZone), the
// reason it gives (whyNotAt) and the attacks a step sets off (attacksOf), on steps made up here. Practice (answerStep) and the run (answerFightStep)
// only call scoreClick, so the last test checks, on every fight, that each one passes its click through.
import { assert, describe, expect, test, vi } from "vitest";
import { answerFightStep, newFightState } from "../../src/lib/fight";
import { dist, inZone, zoneCenter } from "../../src/lib/geometry";
import { answerStep } from "../../src/lib/practice";
import { askedZone, attacksOf, scoreClick, stepZone, whyNotAt } from "../../src/lib/scoring";
import type { Overlay, Point, Scene, Step, StepResult } from "../../src/types";
import { CODES } from "../codes";
import { ENGINE_FIGHTS } from "../fights";

// scoreClick stays the real one, wrapped in a spy, so the last test can see each call.
vi.mock(import("../../src/lib/scoring"), async (importOriginal) => {
  const mod = await importOriginal();
  return { ...mod, scoreClick: vi.fn(mod.scoreClick) };
});

/** A step whose correct spot is a circle of radius 10 north of the middle. */
const north = (extra: Partial<Step> = {}): Step => ({ question: "Where?", answer: ["North."], zone: { c: [50, 20], r: 10 }, ...extra });

test("a click in the zone is correct, keeps the spot and gives no reason", () => {
  expect(scoreClick(north(), [], 0, [52, 22])).toEqual({ spot: [52, 22], correct: true, zone: { c: [50, 20], r: 10 }, drop: null });
});

test("a click out of the zone is incorrect, with the step's reason when it has one", () => {
  const why = () => "The boss hits you there.";
  expect(scoreClick(north(), [], 0, [50, 80])).toEqual({ spot: [50, 80], correct: false, zone: { c: [50, 20], r: 10 }, drop: null });
  expect(scoreClick(north({ whyNot: why }), [], 0, [50, 80])?.why).toBe("The boss hits you there.");
  // A correct click never asks for a reason.
  expect(scoreClick(north({ whyNot: why }), [], 0, [50, 20])).not.toHaveProperty("why");
});

test("no click (p null) is the middle of the zone, the spot Watch the Correct Moves answers with", () => {
  expect(scoreClick(north(), [], 0, null)).toMatchObject({ spot: [50, 20], correct: true });
});

test("a step you were too slow for is incorrect wherever you stand, with no reason", () => {
  const r = scoreClick(north({ whyNot: () => "Too far." }), [], 0, [50, 20], true);
  expect(r).toMatchObject({ spot: [50, 20], correct: false });
  expect(r).not.toHaveProperty("why");
});

test("a puddle drops where you clicked, or in the middle of the zone after an incorrect click", () => {
  const step = north({ drop: { r: 5, life: 3 } });
  expect(scoreClick(step, [], 0, [45, 20])?.drop).toEqual([45, 20]);
  expect(scoreClick(step, [], 0, [90, 90])?.drop).toEqual([50, 20]);
});

test("the zone turns with the arena and can depend on earlier answers; a step with no zone scores nothing", () => {
  // A quarter turn clockwise moves north to east.
  expect(askedZone(north(), [], 1)).toEqual({ c: [80, 50], r: 10 });
  expect(scoreClick(north(), [], 1, [80, 50])?.correct).toBe(true);
  expect(scoreClick(north(), [], 1, [50, 20])?.correct).toBe(false);
  // zoneFrom builds the zone from the answers before it: here, around the last spot.
  const earlier: StepResult[] = [{ spot: [30, 70], correct: true, zone: { c: [30, 70], r: 5 }, drop: null }];
  const follow: Step = { question: "Again?", answer: ["Same spot."], zoneFrom: (res) => ({ c: res[res.length - 1].spot, r: 3 }) };
  expect(askedZone(follow, earlier, 0)).toEqual({ c: [30, 70], r: 3 });
  // A rule zone turns too: its label and shapes, and its rule reads the turned point turned back.
  const rule = { fn: (p: Point) => p[0] < 50, label: [25, 50] as Point, show: [] };
  const turned = askedZone({ question: "West?", answer: ["West."], zone: rule }, [], 1);
  if (!turned) throw new Error("the rule zone");
  expect(zoneCenter(turned)).toEqual([50, 25]);
  expect(inZone([50, 20], turned)).toBe(true);
  expect(inZone([50, 80], turned)).toBe(false);
  const none: Step = { question: "Nothing?", answer: ["Nothing."] };
  expect(askedZone(none, [], 0)).toBeUndefined();
  expect(scoreClick(none, [], 0, [50, 50])).toBeNull();
});

test("whyNotAt turns the click back to the unturned arena before it asks the step", () => {
  const seen: Point[] = [];
  const step = north({
    whyNot: (p) => {
      seen.push(p);
      return "Out.";
    },
  });
  // East on an arena turned a quarter turn is north on the unturned one.
  expect(whyNotAt(step, [], [80, 50], 1)).toBe("Out.");
  expect(seen).toEqual([[50, 20]]);
  expect(whyNotAt(north(), [], [80, 50], 1)).toBeUndefined();
});

test("stepZone gives a step's fixed zone, or builds it from the answers so far", () => {
  const fixed: Step = { question: "", answer: [], zone: { c: [50, 50], r: 5 } };
  assert.deepEqual(stepZone(fixed, []), { c: [50, 50], r: 5 });
  const built: Step = { question: "", answer: [], zoneFrom: (res: StepResult[]) => ({ c: res[0].spot, r: 3 }) };
  const res: StepResult[] = [{ spot: [10, 20], correct: true, zone: { c: [10, 20], r: 3 }, drop: null }];
  assert.deepEqual(stepZone(built, res), { c: [10, 20], r: 3 });
  assert.isUndefined(stepZone({ question: "", answer: [] }, []));
});

test("a free-for-all spread cuts a spread around every other player out of the zone", () => {
  const step: Step = {
    question: "",
    answer: [],
    zone: { c: [50, 50], r: 20 },
    party: { MT: [50, 35], OT: "you" },
    spread: { r: 10, freeForAll: true },
  };
  const z = stepZone(step, []);
  if (!z || !("fn" in z)) throw new Error("a rule zone");
  assert.isTrue(inZone([50, 60], z), "in the area, away from MT");
  assert.isFalse(inZone([50, 40], z), "in MT's spread");
  assert.isFalse(inZone([50, 75], z), "out of the area");
  assert.deepEqual(z.holes, [{ c: [50, 35], r: 10 }], "only MT has a spot");
  assert.deepEqual(z.show, [{ c: [50, 50], r: 20 }]);
  // The shown spot moves out of a hole to the nearest clear spot.
  const onMt = stepZone({ ...step, party: { MT: [50, 50] } }, []);
  if (!onMt || !("fn" in onMt)) throw new Error("a rule zone");
  assert.isAtLeast(dist(onMt.label, [50, 50]), 10);
  assert.isTrue(inZone(onMt.label, onMt));
  // Not a free-for-all: the zone is the step's own.
  assert.deepEqual(stepZone({ ...step, spread: { r: 10 } }, []), { c: [50, 50], r: 20 });
});

test("attacksOf: a step's named hits, or else the attacks it reveals and cues", () => {
  const circle: Overlay = { t: "aoe", x: 50, y: 50, r: 10 },
    lane: Overlay = { t: "lane", rect: [0, 0, 10, 100], soft: true },
    tag: Overlay = { t: "tag", x: 0, y: 0, text: "A" };
  const base: Step = { question: "Where?", answer: ["There."], zone: { c: [50, 50], r: 5 } };
  assert.deepEqual(attacksOf({ ...base, reveal: [circle, tag], cue: [lane] }), [circle], "a tag and a soft lane hurt nobody");
  assert.deepEqual(attacksOf({ ...base, reveal: [circle], hits: [] }), [], "hits, when named, replace what it reveals");
});

describe.each(ENGINE_FIGHTS)("$id", (data) => {
  test("Practice and the run score a click by passing it to scoreClick as it is", async () => {
    const { scoreClick: real } = await vi.importActual<typeof import("../../src/lib/scoring")>("../../src/lib/scoring");
    const first = north(),
      second = north({ question: "Then?" }),
      scene: Scene = { setup: [], rule: [], steps: [first, second], overlays: [] },
      earlier: StepResult[] = [{ spot: [50, 20], correct: true, zone: { c: [50, 20], r: 10 }, drop: null }];
    // Each call keeps its arguments as they were when it was called, and its result.
    const calls: unknown[][] = [];
    vi.mocked(scoreClick).mockImplementation((step, results, ...rest) => {
      const r = real(step, results, ...rest);
      calls.push([step, [...results], ...rest, r]);
      return r;
    });
    // Practice answers the step after the earlier answers, on the arena turned as given.
    const practice = answerStep(scene, 3, earlier, [10, 50]);
    expect(calls).toEqual([[second, earlier, 3, [10, 50], practice]]);
    // The run does the same on the fight's mechanic, and passes on a step you were too slow for.
    const fight = data.fullFight.build("H1", CODES[0], data.fullFight.random);
    const s = newFightState("watch", { ...fight, segs: [{ ...fight.segs[0], scene, quarterTurns: 3 }] });
    s.results[0] = [...earlier];
    calls.length = 0;
    answerFightStep(s, 0, [10, 50], true);
    expect(calls).toEqual([[second, earlier, 3, [10, 50], true, expect.anything()]]);
    expect(s.results[0][1]).toEqual({ ...(calls[0][5] as StepResult), missed: true });
    vi.mocked(scoreClick).mockRestore();
  });
});

test("a free-for-all spread scores a click in another player's spread as incorrect, on a turned arena too", () => {
  const step: Step = {
    question: "Spread?",
    answer: ["Anywhere clear."],
    zone: { c: [50, 50], r: 20 },
    party: { MT: [50, 35] },
    spread: { r: 10, freeForAll: true },
  };
  expect(scoreClick(step, [], 0, [50, 40])?.correct).toBe(false);
  expect(scoreClick(step, [], 0, [50, 60])?.correct).toBe(true);
  // A quarter turn moves MT's spread from north to east of the middle.
  expect(scoreClick(step, [], 1, [60, 50])?.correct).toBe(false);
  expect(scoreClick(step, [], 1, [40, 50])?.correct).toBe(true);
});
