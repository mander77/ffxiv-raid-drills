// Learn's mechanic and timeline cards of every fight: each has one correct answer, short lines, a reading
// time the quick round can give, and its place in the mechanic chips; the timeline runs in time order.

import { assert, describe, test } from "vitest";
import { readingMs } from "../../../src/lib/quickRound";
import { sec } from "../../../src/lib/time";
import { FIGHT_DATA } from "../../fights";
import { assertLines } from "../../lines";
import { rolesOf } from "../../roles";

describe.each(FIGHT_DATA)("$id", (fight) => {
  const ALL = [...fight.learnCards, ...fight.timelineCards];

  test("every question has one correct answer and no repeated options", () => {
    for (const item of ALL)
      for (const role of rolesOf(fight, item.id)) {
        const q = item.build(role);
        assert.equal(q.options.filter((o) => o.correct).length, 1, item.id);
        assert.equal(new Set(q.options.map((o) => o.text)).size, q.options.length, item.id);
        assert.ok(q.prompt, item.id);
        assertLines(q.why, `${item.id} why`);
        assertLines(q.rule, `${item.id} rule`);
      }
  });

  test("every question can be read in the quick round's time: 30 seconds at most", () => {
    for (const item of ALL)
      for (const role of rolesOf(fight, item.id)) {
        const q = item.build(role),
          ms = readingMs([q.prompt, ...q.options.map((o) => o.text)]);
        assert.isAtMost(ms, 30000, `${item.id} ${role} takes ${ms} ms to read`);
      }
  });

  test("question ids are unique", () => {
    const ids = ALL.map((x) => x.id);
    assert.equal(new Set(ids).size, ids.length);
  });

  test("the timeline runs in time order", () => {
    const { timeline } = fight;
    for (let i = 1; i < timeline.length; i++) assert.isAbove(sec(timeline[i].time), sec(timeline[i - 1].time), timeline[i].name);
  });

  test("a row that comes back to an earlier row names a row before it", () => {
    fight.timeline.forEach((row, i) => {
      if (row.after === undefined) return;
      const first = fight.timeline.findIndex((x) => x.name === row.after);
      assert.isAtLeast(first, 0, `${row.name}: no row ${row.after}`);
      assert.isBelow(first, i, `${row.name} comes after ${row.after}`);
    });
  });

  test("every Learn card is in exactly one mechanic chip", () => {
    const grouped = fight.learnGroups.flatMap((g) => g.ids);
    assert.sameMembers(
      grouped,
      fight.learnCards.map((q) => q.id),
      "the chips cover each Learn card",
    );
    assert.equal(new Set(grouped).size, grouped.length, "no card is in two chips");
  });
});
