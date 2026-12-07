import { assert, expect, test } from "vitest";
import { GREEN_FOR } from "../../src/lib/fight";
import { clockRocksAt, latestRocks, sceneRocksAt, withoutChangedRocks, withoutClockRocks } from "../../src/lib/rocks";
import type { FightSeg, Overlay, RockChange, Scene } from "../../src/types";

test("clockRocksAt: each rock as its last change left it, and what goes off with a change, for a moment", () => {
  const blast = { t: "aoe", x: 20, y: 20, r: 5 } as const;
  const changes: RockChange[] = [
    { at: 10, rock: [20, 20], state: "broken" },
    { at: 14, rock: [20, 20], state: "gone", overlays: [blast] },
  ];
  expect(clockRocksAt(changes, 9).pieces).toEqual([]);
  expect(clockRocksAt(changes, 10).pieces).toEqual([{ t: "rock", x: 20, y: 20, state: "broken" }]);
  expect(clockRocksAt(changes, 14).pieces).toEqual([{ t: "rock", x: 20, y: 20, state: "gone" }, blast]);
  expect(clockRocksAt(changes, 14 + GREEN_FOR).pieces).toEqual([{ t: "rock", x: 20, y: 20, state: "gone" }]);
  // The key changes with each change, and when its explosion goes.
  expect(new Set([9, 10, 14, 14 + GREEN_FOR].map((t) => clockRocksAt(changes, t).key)).size).toBe(4);
});

test("withoutClockRocks takes the pieces the clock draws out of a scene, but keeps them in its hits", () => {
  const blast: Overlay = { t: "aoe", x: 20, y: 20, r: 5 };
  const changes: RockChange[] = [{ at: 14, rock: [20, 20], state: "gone", overlays: [blast] }];
  const seg: FightSeg = {
    title: "Rocks",
    drills: [],
    quarterTurns: 0,
    from: 0,
    due: [10],
    scene: {
      setup: [],
      rule: [],
      boss: { x: 50, y: 50, f: null },
      overlays: [
        { t: "rock", x: 20, y: 20 },
        { t: "rock", x: 20, y: 20, state: "broken", until: 0 },
        { t: "rock", x: 30, y: 30, state: "broken" },
      ],
      steps: [
        {
          question: "Where?",
          answer: ["Here."],
          zone: { c: [70, 70], r: 5 },
          cue: [{ ...blast, until: 0 }],
          reveal: [blast, { t: "rock", x: 20, y: 20, state: "broken" }],
          hits: [blast],
        },
      ],
    },
  };
  const sc = withoutClockRocks(seg, changes).scene;
  // The clock alone draws a rock it knows, whole or not; a rock it does not know keeps its state.
  expect(sc.overlays).toEqual([{ t: "rock", x: 30, y: 30, state: "broken" }]);
  expect(sc.steps[0].cue).toEqual([]);
  expect(sc.steps[0].reveal).toEqual([]);
  expect(sc.steps[0].hits).toEqual([blast]);
  expect(withoutClockRocks(seg, [])).toBe(seg);
});

test("latestRocks keeps the last piece at each rock's spot", () => {
  const rocks: Overlay[] = [
    { t: "rock", x: 10, y: 90 },
    { t: "aoe", x: 10, y: 90, r: 5 },
    { t: "rock", x: 26, y: 74 },
    { t: "rock", x: 10, y: 90, state: "broken" },
    { t: "rock", x: 26, y: 74, state: "gone" },
    { t: "rock", x: 10, y: 90, state: "broken" },
  ];
  assert.deepEqual(latestRocks(rocks), [
    { t: "rock", x: 10, y: 90, state: "broken" },
    { t: "rock", x: 26, y: 74, state: "gone" },
  ]);
});

test("withoutChangedRocks leaves out a whole rock that a shown piece breaks or removes, and no other", () => {
  const rocks: Overlay[] = [
    { t: "rock", x: 10, y: 90 },
    { t: "rock", x: 26, y: 74 },
    { t: "rock", x: 39, y: 61 },
  ];
  const changed: Overlay[] = [
    { t: "rock", x: 10, y: 90, state: "broken" },
    { t: "rock", x: 26, y: 74, state: "gone" },
  ];
  assert.deepEqual(withoutChangedRocks(rocks, changed), [{ t: "rock", x: 39, y: 61 }]);
});

test("sceneRocksAt gives the rocks on the floor after a step, turned, less those gone", () => {
  const sc: Scene = {
    setup: [],
    rule: [],
    overlays: [{ t: "rock", x: 20, y: 30 }],
    steps: [
      { question: "1?", answer: ["1."], zone: { c: [50, 50], r: 5 }, reveal: [{ t: "rock", x: 80, y: 30 }] },
      { question: "2?", answer: ["2."], zone: { c: [50, 50], r: 5 }, reveal: [{ t: "rock", x: 20, y: 30, state: "gone" }] },
    ],
  };
  assert.deepEqual(sceneRocksAt(sc, 0, 0), [
    [20, 30],
    [80, 30],
  ]);
  assert.deepEqual(sceneRocksAt(sc, 1, 0), [[80, 30]]);
  // A quarter turn clockwise: the north-east rock goes to the south-east.
  assert.deepEqual(sceneRocksAt(sc, 1, 1), [[70, 80]]);
});
