// M11S through the shared build steps (src/lib/fightBuild.ts): its lines, its picks. The rules
// for every fight are in test/lib/fightBuild.test.ts.
import { describe, expect, test } from "vitest";
import { ABILITIES } from "../../../../src/data/fights/m11s/abilities";
import { COMET_R, REACH } from "../../../../src/data/fights/m11s/attacks";
import { buildFight, CHOICE_ROWS, RANDOM, TURN_AFTER } from "../../../../src/data/fights/m11s/fight";
import { categoriesAt, cleanChoices, finishFight } from "../../../../src/lib/fightBuild";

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

test("cleanChoices keeps a value only when its row lists it", () => {
  expect(cleanChoices(CHOICE_ROWS, RANDOM, { raw: "axe", ult: "sideways", nope: "1" })).toEqual({ ...RANDOM, raw: "axe" });
  expect(cleanChoices(CHOICE_ROWS, RANDOM, "raw=axe")).toEqual(RANDOM);
});
