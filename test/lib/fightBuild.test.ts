// The shared build steps from a fight's data to what the site uses, on every fight and on the
// made-up test fight. M11S's own lines and picks are in test/data/fights/m11s/fightBuild.test.ts.
import { describe, expect, test } from "vitest";
import { buildHits, categoriesAt, cleanChoices, finishFight, phaseNear, timelineCategories, tlAbilities } from "../../src/lib/fightBuild";
import { READY_ROLES } from "../../src/lib/party";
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
    for (let k = 1; k < f.hits.length; k++) expect(f.hits[k].time).toBeGreaterThanOrEqual(f.hits[k - 1].time);
    for (const e of f.lines) {
      expect(e.cats, e.name).toEqual(categoriesAt(data.abilities, e.time));
      const raidHit = f.hits.some((h) => h.kind === "raid" && h.name === e.name && Math.abs(h.time - e.time) < 0.05);
      expect(e.raidwide, e.name).toBe(e.cats.includes("enrage") || raidHit);
    }
  });

  test.each(READY_ROLES)("%s: the full fight's mechanics are in time order, with no mark of your own", (role) => {
    const f = data.fullFight.build(role, "K7Q2", data.fullFight.random);
    for (let i = 1; i < f.segs.length; i++) expect(f.segs[i].from).toBeGreaterThanOrEqual(f.segs[i - 1].from);
    for (const seg of f.segs)
      expect(
        seg.scene.overlays.filter((o) => o.t === "mark" && o.label === role),
        seg.title,
      ).toEqual([]);
  });

  test("finishFight sorts the mechanics in time order and drops your own mark, whatever the fight gives", () => {
    const f = data.fullFight.build("H1", "K7Q2", data.fullFight.random);
    const you = { t: "mark", x: 50, y: 50, label: "H1" } as const;
    const given = [...f.segs].reverse().map((seg) => ({ ...seg, scene: { ...seg.scene, overlays: [...seg.scene.overlays, you] } }));
    const again = finishFight({ ...f, segs: given }, "H1", data);
    expect(again.segs.map((seg) => seg.from)).toEqual(f.segs.map((seg) => seg.from));
    for (const seg of again.segs) expect(seg.scene.overlays).not.toContainEqual(you);
    expect(again.reach).toEqual({ hitbox: data.arena.hitbox, melee: data.arena.melee });
    expect(again.rockR).toBe(data.arena.rockR);
    expect(again.turnAfter).toBe(data.fullFight.turnAfter);
  });

  test("a moment's phase is the phase of the ability nearest to it, and every timeline card has its phase", () => {
    for (const a of data.abilities) expect(phaseNear(data.abilities, a.time)).toBe(a.phase);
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
