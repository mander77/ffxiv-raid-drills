import { assert, test } from "vitest";
import { angOf, attacksOf, dist, inZone, leftOf, polar, rot, rotZone, stepZone, takeTetherEnd } from "../../src/lib/geometry";
import type { Overlay, Step, StepResult, TakeTether } from "../../src/types";

test("rot turns a point a quarter turn clockwise about the arena center", () => {
  assert.deepEqual(rot([50, 10], 1), [90, 50]);
  assert.deepEqual(rot([50, 10], 2), [50, 90]);
  assert.deepEqual(rot([50, 10], 4), [50, 10]);
});

test("rotZone keeps rectangles as min/max corners", () => {
  assert.deepEqual(rotZone({ rect: [0, 8, 26, 48] }, 1), { rect: [52, 0, 92, 26] });
});

test("angOf measures degrees clockwise from north", () => {
  assert.equal(angOf([0, -1]), 0);
  assert.equal(angOf([1, 0]), 90);
  assert.equal(angOf([0, 1]), 180);
  assert.equal(angOf([-1, 0]), 270);
});

test("leftOf gives the left-hand side of a facing", () => {
  assert.deepEqual(leftOf([1, 0]), [0, -1]);
});

test("inZone handles circles, rectangles and rule zones", () => {
  assert.ok(inZone([52, 50], { c: [50, 50], r: 3 }));
  assert.notOk(inZone([54, 50], { c: [50, 50], r: 3 }));
  assert.ok(inZone([10, 20], { rect: [0, 0, 25, 25] }));
  assert.ok(inZone([1, 1], { fn: (p) => p[0] < 5, label: [1, 1], show: [] }));
});

test("polar finds the point at an angle clockwise from north, and dist measures between points", () => {
  const close = (p: number[], q: number[]): void => {
    assert.closeTo(p[0], q[0], 1e-9);
    assert.closeTo(p[1], q[1], 1e-9);
  };
  close(polar(0, 10), [50, 40]);
  close(polar(90, 10), [60, 50]);
  close(polar(180, 5, [20, 20]), [20, 25]);
  assert.equal(dist([0, 0], [3, 4]), 5);
});

test("stepZone gives a step's fixed zone, or builds it from the answers so far", () => {
  const fixed: Step = { question: "", answer: [], zone: { c: [50, 50], r: 5 } };
  assert.deepEqual(stepZone(fixed, []), { c: [50, 50], r: 5 });
  const built: Step = { question: "", answer: [], zoneFrom: (res: StepResult[]) => ({ c: res[0].spot, r: 3 }) };
  const res: StepResult[] = [{ spot: [10, 20], correct: true, zone: { c: [10, 20], r: 3 }, drop: null }];
  assert.deepEqual(stepZone(built, res), { c: [10, 20], r: 3 });
  assert.isUndefined(stepZone({ question: "", answer: [] }, []));
});

test("takeTetherEnd: a taken tether ends at its player on its line, else at its rock", () => {
  const t: TakeTether = { portal: { t: "portal", x: 0, y: 50, vert: false }, rock: [40, 50], by: "MT", onLineWithin: 3 };
  assert.deepEqual(takeTetherEnd(t, undefined), [40, 50], "nobody there: at the rock");
  assert.deepEqual(takeTetherEnd(t, [20, 52]), [20, 52], "on the line: at the player");
  assert.deepEqual(takeTetherEnd(t, [20, 54]), [40, 50], "too far to the side: at the rock");
  assert.deepEqual(takeTetherEnd(t, [45, 50]), [40, 50], "past the rock: at the rock");
});

test("attacksOf: a step's named hits, or else the attacks it reveals and cues", () => {
  const circle: Overlay = { t: "aoe", x: 50, y: 50, r: 10 },
    lane: Overlay = { t: "lane", rect: [0, 0, 10, 100], soft: true },
    tag: Overlay = { t: "tag", x: 0, y: 0, text: "A" };
  const base: Step = { question: "Where?", answer: ["There."], zone: { c: [50, 50], r: 5 } };
  assert.deepEqual(attacksOf({ ...base, reveal: [circle, tag], cue: [lane] }), [circle], "a tag and a soft lane hurt nobody");
  assert.deepEqual(attacksOf({ ...base, reveal: [circle], hits: [] }), [], "hits, when named, replace what it reveals");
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

test("rotZone turns a rule zone: its label, shapes and holes, and its rule", () => {
  const z = rotZone({ fn: (p) => p[1] < 50, label: [50, 25], show: [{ rect: [0, 0, 100, 50] }], holes: [{ c: [50, 10], r: 5 }] }, 1);
  if (!("fn" in z)) throw new Error("a rule zone");
  assert.deepEqual(z.label, [75, 50]);
  assert.deepEqual(z.show, [{ rect: [50, 0, 100, 100] }]);
  assert.deepEqual(z.holes, [{ c: [90, 50], r: 5 }]);
  assert.isTrue(inZone([80, 50], z), "north turned to east");
  assert.isFalse(inZone([20, 50], z));
});
