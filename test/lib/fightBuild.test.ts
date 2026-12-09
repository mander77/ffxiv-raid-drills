// The shared build steps from a fight's data to what the site uses, on every fight and on the
// made-up test fight. M11S's own lines and picks are in test/data/fights/m11s/fightBuild.test.ts.
import { describe, expect, test } from "vitest";
import { buildHits, categoriesAt, cleanChoices, phaseNear, timelineCategories, tlAbilities } from "../../src/lib/fightBuild";
import { ENGINE_FIGHTS } from "../fights";

describe.each(ENGINE_FIGHTS)("$id", (data) => {
  test("a timeline row's categories come from the abilities it covers, in the colour key's order", () => {
    data.timeline.forEach((_row, i) => {
      const cats = timelineCategories(data.abilities, data.timeline, i);
      for (const a of tlAbilities(data.abilities, data.timeline, i)) for (const c of a.cats) expect(cats).toContain(c);
    });
  });

  test("the full fight's hits come from its ability list, and its lines carry their categories and raidwides", () => {
    const f = data.fullFight.build("H1", "K7Q2", data.fullFight.random);
    expect(f.hits).toEqual(buildHits(data.abilities, f.lines));
    for (let k = 1; k < f.hits.length; k++) expect(f.hits[k].t).toBeGreaterThanOrEqual(f.hits[k - 1].t);
    for (const e of f.lines) {
      expect(e.cats, e.name).toEqual(categoriesAt(data.abilities, e.t));
      const raidHit = f.hits.some((h) => h.kind === "raid" && h.name === e.name && Math.abs(h.t - e.t) < 0.05);
      expect(e.raidwide, e.name).toBe(e.cats.includes("enrage") || raidHit);
    }
  });

  test("a moment's phase is the phase of the ability nearest to it, and every timeline card has its phase", () => {
    for (const a of data.abilities) expect(phaseNear(data.abilities, a.t)).toBe(a.phase);
    const phases = data.phases.map((p) => p.name);
    for (const card of data.timelineCards) expect(phases, card.id).toContain(card.phase);
  });

  test("cleanChoices keeps each value its row lists, and nothing else", () => {
    const { rows, random } = data.fullFight;
    for (const row of rows)
      for (const [value] of row.options) expect(cleanChoices(rows, random, { [row.key]: value })).toEqual({ ...random, [row.key]: value });
    expect(cleanChoices(rows, random, { nope: "1", ...Object.fromEntries(rows.map((r) => [r.key, "not a value"])) })).toEqual(random);
    expect(cleanChoices(rows, random, "a=b")).toEqual(random);
  });
});
