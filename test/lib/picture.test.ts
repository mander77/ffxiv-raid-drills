import { assert, test } from "vitest";
import { TARGET_R } from "../../src/lib/drawSizes";
import { dist, polar } from "../../src/lib/geometry";
import { partyOf } from "../../src/lib/party";
import {
  ALL,
  around,
  cluster,
  drillPicture,
  G1,
  G2,
  hit,
  mark,
  meteorMarks,
  NONTANK,
  orderOnTarget,
  PAIRED,
  type PartySizes,
  pairsAt,
  pictureSeed,
  ring,
  sceneParty,
  show,
  spotsOf,
  TANKS,
  tag,
  target,
  you,
  youAt,
  youIn,
  yourSpot,
} from "../../src/lib/picture";
import type { Drill, Overlay, Point, Scene } from "../../src/types";
import { TEST_FIGHT } from "../fixtures/testFight";

/** The test fight's sizes, for the other players' routes. */
const SIZES: PartySizes = { reach: { hitbox: 10, melee: 18 }, rockR: 5 };

test("the party lists hold every role once, and each light party list is that light party", () => {
  assert.deepEqual(ALL, ["MT", "OT", "M1", "M2", "H1", "H2", "R1", "R2"]);
  assert.deepEqual([...TANKS, ...NONTANK], ALL);
  assert.sameMembers([...G1, ...G2], [...ALL]);
  for (const x of G1) assert.equal(partyOf(x).lp, 1);
  for (const x of G2) assert.equal(partyOf(x).lp, 2);
  assert.sameMembers([...PAIRED], [...ALL]);
});

test("a cluster packs its marks around its middle, and a ring puts them all at one distance", () => {
  const c: Point = [40, 60];
  const spots = spotsOf(cluster(c));
  assert.lengthOf(spots, 8);
  const mid: Point = [spots.reduce((n, p) => n + p[0], 0) / 8, spots.reduce((n, p) => n + p[1], 0) / 8];
  assert.closeTo(mid[0], c[0], 1e-9);
  assert.closeTo(mid[1], c[1], 1e-9);
  for (const p of spotsOf(ring(ALL, 20, 0, 45, c))) assert.closeTo(dist(p, c), 20, 1e-9);
  assert.deepEqual(
    pairsAt([
      [10, 10],
      [90, 90],
    ]).map((pair) => pair.length),
    [2, 2],
  );
});

test("spotsOf and meteorMarks read only the player marks", () => {
  const os: Overlay[] = [tag(50, 8, "A TAG"), mark(30, 40, "H1"), target([1, 2]), mark(70, 40, "H2")];
  assert.deepEqual(spotsOf(os), [
    [30, 40],
    [70, 40],
  ]);
  assert.deepEqual(meteorMarks(os), [
    { t: "meteorMark", x: 30, y: 40 },
    { t: "meteorMark", x: 70, y: 40 },
  ]);
});

test("an order number on a target sits down and to the right, on the target's edge", () => {
  const o = orderOnTarget([50, 50], 2);
  assert.equal(o.t, "order");
  if (o.t !== "order") return;
  assert.equal(o.n, 2);
  const [x, y] = polar(135, TARGET_R, [50, 50]);
  assert.closeTo(o.x, x, 1e-9);
  assert.closeTo(o.y, y, 1e-9);
});

test("yourSpot finds your mark, and fails when the scene draws none", () => {
  assert.deepEqual(yourSpot([mark(20, 30, "R1")], "R1"), [20, 30]);
  assert.throws(() => yourSpot([], "R1"), "no mark for R1");
});

test("around stacks every other player with you", () => {
  const party = around("M2", [50, 70]);
  assert.lengthOf(Object.keys(party), 7);
  assert.notProperty(party, "M2");
  for (const p of Object.values(party)) assert.isBelow(dist(p, [50, 70]), 10);
});

test("a preview draws you in your job type's colour, with the attack it assumes under you", () => {
  assert.deepEqual(you("OT", [1, 2]), { t: "mark", x: 1, y: 2, label: "OT" });
  assert.deepEqual(youAt("H1", [10, 20]).zones, [{ c: [10, 20], r: 5 }]);
  assert.deepEqual(youIn("H1", { c: [30, 30], r: 4 }).pieces, [you("H1", [30, 30])]);
  const attack = target([5, 5]);
  assert.deepEqual(hit(show([you("H1", [0, 0])]), [attack]).pieces, [attack, you("H1", [0, 0])]);
});

test("drillPicture shows a drill step: its answer zone, you on it, and the others after it", () => {
  const drill = TEST_FIGHT.drills[0];
  const step = drill.build("H1", null).steps[0];
  const pic = drillPicture(drill, "H1", null, 0, SIZES);
  assert.deepEqual(pic.answer, [pic.zone]);
  assert.deepEqual(pic.zone, step.zone);
  assert.deepEqual(pic.hits, []);
  assert.deepEqual(pic.after, [you("H1", [50, 80])]);
  assert.isFalse(pic.split);
  // Every other player stands where the step sends them.
  assert.deepEqual(pic.party, sceneParty(drill.build("H1", null), 0, SIZES));
  assert.deepEqual(pic.party?.MT, step.party?.MT);
  assert.notProperty(pic.party ?? {}, "H1");
});

test("drillPicture draws no other player itself: those with a start spot or a spot of their own are in party", () => {
  const sc: Scene = {
    setup: ["Test."],
    rule: ["Test."],
    boss: { x: 50, y: 50, f: 0 },
    overlays: [],
    party: { role: "H1", start: { MT: [50, 30] } },
    steps: [{ question: "Where?", zone: { c: [50, 80], r: 10 }, answer: ["South."], party: { MT: [50, 30], OT: [60, 30] } }],
  };
  const drill: Drill = { id: "t-start", order: 1, phase: "Test", time: "0:10", title: "Start", kind: "spread", build: () => sc };
  const pic = drillPicture(drill, "H1", null, 0, SIZES);
  assert.deepEqual(pic.overlays, []);
  assert.deepEqual(pic.after, [you("H1", [50, 80])]);
  assert.deepEqual(pic.party?.MT, [50, 30], "a start spot");
  assert.deepEqual(pic.party?.OT, [60, 30], "a spot of their own");
});

test("drillPicture draws what lands on you on your spot", () => {
  const onYou = target([0, 0]);
  const sc: Scene = {
    setup: ["Test."],
    rule: ["Test."],
    boss: { x: 50, y: 50, f: 0 },
    overlays: [],
    party: { role: "H1" },
    steps: [
      {
        question: "Where?",
        zone: { c: [50, 80], r: 10 },
        answer: ["South."],
        revealOnSpot: (p) => [{ ...onYou, x: p[0], y: p[1] }],
      },
    ],
  };
  const drill: Drill = { id: "t-on-you", order: 1, phase: "Test", time: "0:10", title: "On You", kind: "spread", build: () => sc };
  const pic = drillPicture(drill, "H1", null, 0, SIZES);
  assert.deepEqual(pic.after, [target([50, 80]), you("H1", [50, 80])]);
  assert.deepEqual(pic.hits, [], "the hits stay without you");
});

test("drillPicture fails on a step whose zone depends on earlier answers", () => {
  const drill: Drill = {
    ...TEST_FIGHT.drills[0],
    id: "t-no-zone",
    build: (role, v) => {
      const sc = TEST_FIGHT.drills[0].build(role, v);
      return { ...sc, steps: [{ ...sc.steps[0], zone: undefined, zoneFrom: () => ({ c: [50, 80], r: 10 }) }] };
    },
  };
  assert.throws(() => drillPicture(drill, "H1", null, 0, SIZES), "t-no-zone step 0 has no fixed zone");
});

test("a picture's seed names its drill", () => {
  assert.equal(pictureSeed("m-dance"), "picture m-dance");
});

test("sceneParty puts the others at a step's spots, or with you where it says so", () => {
  const sc = TEST_FIGHT.drills[0].build("H1", null);
  const party = sceneParty(sc, 0, SIZES);
  for (const [x, p] of Object.entries(sc.steps[0].party ?? {})) assert.deepEqual(party[x as keyof typeof party], p);
});
