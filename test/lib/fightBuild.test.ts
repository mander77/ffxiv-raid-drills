// The shared build steps from a fight's data to what the site uses, on every fight and on the
// made-up test fight. M11S's own lines and picks are in test/data/fights/m11s/fightBuild.test.ts.
import { describe, expect, test } from "vitest";
import { cleanChoices, timelineCategories, tlAbilities, withoutClockRocks } from "../../src/lib/fightBuild";
import type { FightSeg, Overlay, RockChange } from "../../src/types";
import { ENGINE_FIGHTS } from "../fights";

describe.each(ENGINE_FIGHTS)("$id", (data) => {
  test("a timeline row's categories come from the abilities it covers, in the colour key's order", () => {
    data.timeline.forEach((_row, i) => {
      const cats = timelineCategories(data.abilities, data.timeline, i);
      for (const a of tlAbilities(data.abilities, data.timeline, i)) for (const c of a.cats) expect(cats).toContain(c);
    });
  });

  test("cleanChoices keeps each value its row lists, and nothing else", () => {
    const { rows, random } = data.fullFight;
    for (const row of rows)
      for (const [value] of row.options) expect(cleanChoices(rows, random, { [row.key]: value })).toEqual({ ...random, [row.key]: value });
    expect(cleanChoices(rows, random, { nope: "1", ...Object.fromEntries(rows.map((r) => [r.key, "not a value"])) })).toEqual(random);
    expect(cleanChoices(rows, random, "a=b")).toEqual(random);
  });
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
          q: "Where?",
          a: ["Here."],
          z: { c: [70, 70], r: 5 },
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
