import { assert, test } from "vitest";
import { ABILITIES, ENRAGE, FIGHT_END } from "../../../../src/data/fights/m11s/abilities";
import { DRILLS } from "../../../../src/data/fights/m11s/drills";
import { buildFight, CHOICE_ROWS } from "../../../../src/data/fights/m11s/fight";
import { CACTBOT_LINES } from "../../../../src/data/fights/m11s/source.gen";
import { cactbot, type LineName } from "../../../../src/data/fights/m11s/sources";
import { buildHits } from "../../../../src/lib/fightBuild";
import { choicesText } from "../../../../src/lib/watch";
import { FEW_FIGHT_CASES } from "../../../m11sCodes";

/** H1's full fight for each code of CODES with Random picks, and for each value of every pick: a
    pick such as the first Raw Steel weapon changes the casts. */
const FIGHTS = FEW_FIGHT_CASES.map(({ code, choices }) => ({
  name: `code ${code}, picks ${choicesText(CHOICE_ROWS, choices) || "random"}`,
  fight: buildFight("H1", code, choices),
}));

test("the ability list runs in time order, and every row says what it does", () => {
  ABILITIES.forEach((a, i) => {
    if (i) assert.isAtLeast(a.time, ABILITIES[i - 1].time, `${a.name} comes before ${ABILITIES[i - 1].name}`);
    assert.isAbove(a.note.length, 10, `${a.name} has no note`);
  });
});

test("every drill a stretch of the full fight names exists", () => {
  const ids = new Set(DRILLS.map((m) => m.id));
  for (const { name, fight } of FIGHTS)
    for (const seg of fight.segs)
      for (const id of seg.drills) assert.ok(ids.has(id), `${name}: ${seg.title} names a drill that does not exist: ${id}`);
});

test("every row is on the fight clock, at the fight clock's time", () => {
  for (const { name, fight: f } of FIGHTS)
    for (const a of ABILITIES) {
      assert.isBelow(a.time, f.end, `${name}: ${a.name} is after the end of the fight clock`);
      assert.ok(
        f.lines.some((e) => Math.abs(e.time - a.time) < 0.05),
        `${name}: ${a.name} at ${a.time} is not a line on the fight timeline`,
      );
    }
});

test("the enrage is the last line of the fight, and the clock ends just after it", () => {
  for (const { name, fight: f } of FIGHTS) {
    const last = f.lines[f.lines.length - 1];
    assert.equal(last.time, ENRAGE, `${name}: the last timeline line is the enrage`);
    assert.isAbove(f.end, ENRAGE, `${name}: the clock ends after the enrage`);
    assert.equal(f.end, FIGHT_END, name);
  }
});

test("the hit rules in the ability list make the fight's hits", () => {
  const hits = buildHits(ABILITIES, FIGHTS[0].fight.lines);
  const dance = hits.filter((h) => /^Dance of Domination \d$/.test(h.name));
  assert.deepEqual(
    dance.map((h) => h.name),
    [1, 2, 3, 4, 5, 6, 7].map((n) => `Dance of Domination ${n}`),
  );
  assert.ok(dance.every((h) => h.kind === "raid"));
  for (const h of dance) assert.equal(h.time, cactbot(h.name as LineName), `${h.name} is at its cactbot line`);
  assert.notOk(
    hits.some((h) => h.name === "Dance of Domination Trophy"),
    "the Trophy cast does no damage: the first hit is Dance of Domination 1",
  );
  const kicks = hits.filter((h) => h.name.startsWith("Heartbreak Kick "));
  assert.equal(kicks.length, 5 + 6 + 7, "one hit per kick line: 5, 6, then 7");
  assert.ok(kicks.every((h) => h.kind === "shared"));
  const massive = hits.filter((h) => h.name.startsWith("Massive Meteor"));
  assert.deepEqual(
    massive.map((h) => [h.kind, h.time]),
    [["shared", 446.4]],
    "one shared hit, at cactbot's first",
  );
  assert.equal(hits[hits.length - 1].kind, "enrage");
  hits.forEach((h, i) => {
    if (i) assert.isAtLeast(h.time, hits[i - 1].time, "hits run in time order");
  });
});

test("every hit of the full fight is at a cactbot line", () => {
  const times = new Set<number>(CACTBOT_LINES.map((l) => l.t));
  for (const { name, fight } of FIGHTS)
    for (const h of buildHits(ABILITIES, fight.lines))
      assert.ok(times.has(h.time), `${name}: ${h.name} at ${h.time} is not a cactbot line`);
});
