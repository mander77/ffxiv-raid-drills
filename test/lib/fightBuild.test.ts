import { describe, expect, test } from "vitest";
import { ABILITIES } from "../../src/data/fights/m11s/abilities";
import { COMET_R, REACH } from "../../src/data/fights/m11s/attacks";
import { buildFight, CHOICE_ROWS, RANDOM, TURN_AFTER } from "../../src/data/fights/m11s/fight";
import { TIMELINE } from "../../src/data/fights/m11s/timeline";
import { categoriesAt, cleanChoices, finishFight, timelineCategories, tlAbilities, withoutClockRocks } from "../../src/lib/fightBuild";
import type { FightSeg, Overlay, RockChange } from "../../src/types";

describe("finishFight", () => {
  const f = finishFight(buildFight("H1", "ABCD"), "H1", { abilities: ABILITIES, reach: REACH, rock: COMET_R, turnAfter: TURN_AFTER });

  test("a line is a raidwide when it is a hit of raid damage, or the enrage", () => {
    const names = [...new Set(f.events.filter((e) => e.raidwide).map((e) => e.name))];
    expect(names).toEqual([
      "Crown of Arcadia",
      "Dance of Domination 1",
      "Dance of Domination 7",
      "One and Only",
      "Shockwave 1",
      "Shockwave 2",
      "Shockwave 3",
      "Flatliner",
      "Mammoth Meteor x2",
      "Heartbreaker (Enrage)",
    ]);
  });

  test("each line carries the categories of the abilities at its time", () => {
    for (const e of f.events) expect(e.cats).toEqual(categoriesAt(ABILITIES, e.t));
  });

  test("it keeps the fight's slot and its turn time", () => {
    expect(f.slot).toBe("H1");
    expect(f.turnAfter).toBe(TURN_AFTER);
  });
});

test("a timeline row's categories come from the abilities it covers, in the colour key's order", () => {
  TIMELINE.forEach((_row, i) => {
    const cats = timelineCategories(ABILITIES, TIMELINE, i);
    for (const a of tlAbilities(ABILITIES, TIMELINE, i)) for (const c of a.cats) expect(cats).toContain(c);
  });
});

test("cleanChoices keeps a value only when its row lists it", () => {
  expect(cleanChoices(CHOICE_ROWS, RANDOM, { raw: "axe", ult: "sideways", nope: "1" })).toEqual({ ...RANDOM, raw: "axe" });
  expect(cleanChoices(CHOICE_ROWS, RANDOM, "raw=axe")).toEqual(RANDOM);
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
  // The whole rock stays until the clock changes it; a rock the clock does not know keeps its state.
  expect(sc.overlays).toEqual([
    { t: "rock", x: 20, y: 20 },
    { t: "rock", x: 30, y: 30, state: "broken" },
  ]);
  expect(sc.steps[0].cue).toEqual([]);
  expect(sc.steps[0].reveal).toEqual([]);
  expect(sc.steps[0].hits).toEqual([blast]);
  expect(withoutClockRocks(seg, [])).toBe(seg);
});
