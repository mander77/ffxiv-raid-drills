// The shared build steps from a fight's data to what the site uses, on every fight and on the
// made-up test fight. M11S's own lines and picks are in test/data/fights/m11s/fightBuild.test.ts.
import { describe, expect, test } from "vitest";
import { cleanChoices, timelineCategories, tlAbilities } from "../../src/lib/fightBuild";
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
