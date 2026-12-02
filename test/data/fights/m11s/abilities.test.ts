import { assert, test } from "vitest";
import { ABILITIES, ENRAGE, FIGHT_END } from "../../../../src/data/fights/m11s/abilities";
import { DRILLS } from "../../../../src/data/fights/m11s/drills";
import { buildFight } from "../../../../src/data/fights/m11s/fight";
import { CACTBOT_LINES } from "../../../../src/data/fights/m11s/source.gen";
import { cactbot, type LineName } from "../../../../src/data/fights/m11s/sources";
import { buildHits } from "../../../../src/lib/fightBuild";

test("the ability list runs in time order, and every row says what it does", () => {
  ABILITIES.forEach((a, i) => {
    if (i) assert.isAtLeast(a.t, ABILITIES[i - 1].t, `${a.name} comes before ${ABILITIES[i - 1].name}`);
    assert.isAbove(a.note.length, 10, `${a.name} has no note`);
  });
});

test("every drill a stretch of the full fight names exists", () => {
  const ids = new Set(DRILLS.map((m) => m.id));
  for (const seg of buildFight("H1").segs)
    for (const id of seg.drills) assert.ok(ids.has(id), `${seg.title} names a drill that does not exist: ${id}`);
});

test("every row is on the fight clock, at the fight clock's time", () => {
  const f = buildFight("H1");
  for (const a of ABILITIES) {
    assert.isBelow(a.t, f.end, `${a.name} is after the end of the fight clock`);
    assert.ok(
      f.events.some((e) => Math.abs(e.t - a.t) < 0.05),
      `${a.name} at ${a.t} is not a line on the fight timeline`,
    );
  }
});

test("the enrage is the last line of the fight, and the clock ends just after it", () => {
  const f = buildFight("H1"),
    last = f.events[f.events.length - 1];
  assert.equal(last.t, ENRAGE, "the last timeline line is the enrage");
  assert.isAbove(f.end, ENRAGE, "the clock ends after the enrage");
  assert.equal(f.end, FIGHT_END);
});

test("the hit rules in the ability list make the fight's hits", () => {
  const hits = buildHits(ABILITIES, buildFight("H1").events);
  const dance = hits.filter((h) => /^Dance of Domination \d$/.test(h.name));
  assert.deepEqual(
    dance.map((h) => h.name),
    [1, 2, 3, 4, 5, 6, 7].map((n) => `Dance of Domination ${n}`),
  );
  assert.ok(dance.every((h) => h.kind === "raid"));
  for (const h of dance) assert.equal(h.t, cactbot(h.name as LineName), `${h.name} is at its cactbot line`);
  assert.notOk(
    hits.some((h) => h.name === "Dance of Domination Trophy"),
    "the Trophy cast does no damage: the first hit is Dance of Domination 1",
  );
  const kicks = hits.filter((h) => h.name.startsWith("Heartbreak Kick "));
  assert.equal(kicks.length, 5 + 6 + 7, "one hit per kick line: 5, 6, then 7");
  assert.ok(kicks.every((h) => h.kind === "shared"));
  const massive = hits.filter((h) => h.name.startsWith("Massive Meteor"));
  assert.deepEqual(
    massive.map((h) => [h.kind, h.t]),
    [["shared", 446.4]],
    "one shared hit, at cactbot's first",
  );
  assert.equal(hits[hits.length - 1].kind, "enrage");
  hits.forEach((h, i) => {
    if (i) assert.isAtLeast(h.t, hits[i - 1].t, "hits run in time order");
  });
});

test("every hit of the full fight is at a cactbot line", () => {
  const times = new Set<number>(CACTBOT_LINES.map((l) => l.t));
  for (const h of buildHits(ABILITIES, buildFight("H1").events)) assert.ok(times.has(h.t), `${h.name} at ${h.t} is not a cactbot line`);
});
