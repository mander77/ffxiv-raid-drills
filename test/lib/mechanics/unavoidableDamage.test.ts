import { assert, test } from "vitest";
import { buildHits } from "../../../src/lib/fightBuild";
import { raidwideCast, raidwideCastDelay, raidwideInstant } from "../../../src/lib/mechanics/unavoidableDamage";

const CAST = { shape: "circle", range: 60, components: ["RaidwideCast"] } as const;
const INSTANT = { shape: "circle", range: 60, components: ["RaidwideInstant"] } as const;
const DELAY = { shape: "single-target", components: ["RaidwideCastDelay"] } as const;

test("raidwideCast: a row of raid damage, at its hit", () => {
  assert.deepEqual(raidwideCast({ name: "Test Raidwide", note: "Raid damage.", ability: CAST, time: 12 }), {
    time: 12,
    name: "Test Raidwide",
    cats: ["raid"],
    note: "Raid damage.",
  });
  assert.deepEqual(raidwideCast({ name: "Split", note: "It splits.", ability: CAST, time: 5, cats: ["spot", "raid"] }).cats, [
    "raid",
    "spot",
  ]);
});

test("raidwideInstant: one hit, or several, each at its own time", () => {
  const hits = [
    { time: 30, name: "Test Hits 1" },
    { time: 31.5, name: "Test Hits 2" },
  ];
  const row = raidwideInstant({ name: "Test Hits", note: "Two hits.", ability: INSTANT, hits });
  assert.equal(row.time, 30);
  assert.deepEqual(row.hit, { times: hits });
  assert.notProperty(raidwideInstant({ name: "One", note: "One hit.", ability: INSTANT, hits: hits.slice(0, 1) }), "hit");
  assert.throws(() => raidwideInstant({ name: "None", note: "", ability: INSTANT, hits: [] }), "raidwideInstant: None has no hit");
});

test("raidwideCastDelay: the row is at the hit, after the cast", () => {
  assert.equal(raidwideCastDelay({ name: "Late", note: "Raid damage.", ability: DELAY, time: 40 }).time, 40);
});

test("a raidwide builder takes only an ability BossMod builds as one", () => {
  assert.throws(
    () => raidwideCast({ name: "Not One", note: "", ability: INSTANT, time: 1 }),
    "raidwideCast: BossMod does not build Not One as a RaidwideCast",
  );
  assert.throws(() => raidwideCastDelay({ name: "Plain", note: "", ability: { shape: "circle", range: 6 }, time: 1 }), "RaidwideCastDelay");
});

test("the engine makes a raid hit of each row: the arena, the fight clock and the cards read it", () => {
  const rows = [
    raidwideCast({ name: "Test Raidwide", note: "", ability: CAST, time: 12 }),
    raidwideInstant({
      name: "Test Hits",
      note: "",
      ability: INSTANT,
      hits: [
        { time: 30, name: "Test Hits 1" },
        { time: 31, name: "Test Hits 2" },
      ],
    }),
  ];
  assert.deepEqual(
    buildHits(rows, []).map((h) => [h.time, h.name, h.kind]),
    [
      [12, "Test Raidwide", "raid"],
      [30, "Test Hits 1", "raid"],
      [31, "Test Hits 2", "raid"],
    ],
  );
});
