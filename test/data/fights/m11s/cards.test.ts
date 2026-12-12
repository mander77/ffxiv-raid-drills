// M11S's own cases of its Timeline cards: the next-mechanic and next-raidwide cards, as M11S's
// the engine's timelineCards builds them from its timeline. test/data/fights/cards.test.ts checks every card of every fight.
import { assert, test } from "vitest";
import { ABILITIES } from "../../../../src/data/fights/m11s/abilities";
import { TIMELINE_CARDS } from "../../../../src/data/fights/m11s/cards";
import { TIMELINE } from "../../../../src/data/fights/m11s/timeline";
import { tlAbilities } from "../../../../src/lib/fightBuild";
import { canOffer } from "../../../../src/lib/timelineCard";
import type { Ability } from "../../../../src/types";
import { CODES, eachOf } from "../../../codes";

/** The abilities that row i of the timeline covers. */
const rowAbilities = (i: number): Ability[] => tlAbilities(ABILITIES, TIMELINE, i);

test("a next-mechanic card never offers a second time before the first time", () => {
  const pointsBack = [
    ["Raw Steel Trophy (Second Time)", "Raw Steel Trophy (Axe or Scythe)"],
    ["Assault Evolved (Second Set)", "Trophy Weapons, Then Assault Evolved"],
    ["Void Stardust (Second Time)", "Trophy Weapons and Void Stardust"],
    ["Great Wall of Fire (Second Time)", "Great Wall of Fire"],
  ];
  for (const [later, first] of pointsBack) {
    const firstAt = TIMELINE.findIndex((e) => e.name === first),
      row = TIMELINE.find((e) => e.name === later);
    assert.isAtLeast(firstAt, 0, first);
    if (!row) throw new Error(`no timeline row ${later}`);
    // The rule the cards draw their incorrect answers by: never before the first time, then any time.
    TIMELINE.slice(0, -1).forEach((_e, i) => {
      assert.equal(canOffer(TIMELINE, row, i), i >= firstAt, `n-${i} can offer ${later}`);
    });
    // And the cards follow it: each card before the first time, built from each fixed code.
    for (let i = 0; i < firstAt; i++) {
      const item = TIMELINE_CARDS.find((x) => x.id === `n-${i}`);
      eachOf(CODES, () => {
        const options = item?.build("H1").options.map((o) => o.text) ?? [];
        assert.notInclude(options, later, `n-${i}`);
      });
    }
  }
});

test("next-raidwide questions ask for the name, not the exact time", () => {
  const raidwide = TIMELINE_CARDS.filter((x) => x.id.startsWith("r-"));
  assert.isAbove(raidwide.length, 0);
  for (const item of raidwide) {
    const q = item.build("H1");
    for (const o of q.options) assert.notMatch(o.text, /\d+:\d\d/, `${item.id}: ${o.text}`);
    // The correct answer is a row with raid damage in the fight list. When it is the same
    // raidwide as the one that just happened, it ends with " again".
    const correct = (q.options.find((o) => o.correct)?.text ?? "").replace(/ again$/, "");
    assert.ok(
      TIMELINE.some((e, i) => rowAbilities(i).some((a) => a.cats.includes("raid")) && e.name === correct),
      item.id,
    );
  }
});

/** The row of the timeline (TIMELINE) that ability a is in. */
const rowOf = (a: Ability): number => TIMELINE.findIndex((_e, i) => rowAbilities(i).includes(a));

test("every raidwide on the ability list is a next-raidwide answer, in fight order", () => {
  // Just after a moment, the next raidwide is the first raid damage still to come, even when it is
  // in the same row (the Dance of Domination hits come after the boss's cast).
  const raids = ABILITIES.filter((a) => a.cats.includes("raid"));
  const answered = new Set<Ability>();
  /** Checks the next-raidwide card with this id, just after the moment t. */
  function check(id: string, t: number): void {
    const next = raids.find((a) => a.time > t);
    const card = TIMELINE_CARDS.find((x) => x.id === id);
    if (!next) {
      assert.isUndefined(card, `${id}: no raidwide comes after it`);
      return;
    }
    assert.ok(card, `${id} is a next-raidwide card`);
    const correct = (card.build("H1").options.find((o) => o.correct)?.text ?? "").replace(/ again$/, "");
    assert.equal(correct, TIMELINE[rowOf(next)].name, `${id}: next is ${next.name}`);
    answered.add(next);
  }
  TIMELINE.forEach((_ev, i) => {
    check(`r-${i}`, rowAbilities(i)[0].time);
    // A row whose raidwide comes after its cast also asks what comes after that raidwide.
    const hit = rowAbilities(i).find((a) => a.cats.includes("raid"));
    if (hit && hit !== rowAbilities(i)[0]) check(`h-${i}`, hit.hit?.times?.at(-1)?.time ?? hit.time);
  });
  // Only the Crown of Arcadia at the pull has no card before it.
  assert.sameMembers(
    raids.filter((a) => !answered.has(a)).map((a) => `${a.name} ${a.time}`),
    [`Crown of Arcadia ${raids[0].time}`],
  );
  // The cards are in fight order.
  const orders = TIMELINE_CARDS.map((x) => x.order);
  assert.deepEqual(
    orders,
    [...orders].sort((a, b) => a - b),
  );
});
