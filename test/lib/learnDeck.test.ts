import { assert, describe, test } from "vitest";
import { learnDeck } from "../../src/lib/learnDeck";
import { firstSec } from "../../src/lib/time";
import { ENGINE_FIGHTS } from "../fights";

describe.each(ENGINE_FIGHTS)("$id", (fight) => {
  const { cards, chips } = learnDeck(fight);

  test("the deck holds every mechanic and timeline card once", () => {
    const ids = cards.map((c) => c.id);
    assert.equal(new Set(ids).size, ids.length, "a timeline card shares an id with a mechanic card");
    assert.sameMembers(
      ids,
      [...fight.learnCards, ...fight.timelineCards].map((c) => c.id),
    );
  });

  test("the timeline cards go by time, each after the mechanic cards of its moment", () => {
    const timeline = new Set(fight.timelineCards.map((c) => c.id));
    for (const [i, card] of cards.entries()) {
      if (!timeline.has(card.id)) continue;
      const mechanicsAfter = cards.slice(i + 1).filter((c) => !timeline.has(c.id));
      const mechanicsBefore = cards.slice(0, i).filter((c) => !timeline.has(c.id));
      assert.isTrue(
        mechanicsAfter.every((c) => firstSec(c.time) > firstSec(card.time)),
        `${card.id} comes before a mechanic card of its time or earlier`,
      );
      assert.isTrue(
        mechanicsBefore.length === 0 || firstSec(mechanicsBefore[mechanicsBefore.length - 1].time) <= firstSec(card.time),
        `${card.id} comes after a later mechanic card`,
      );
    }
  });

  test("each card is in exactly one chip, and a chip's cards are in deck order", () => {
    const ids = cards.map((c) => c.id);
    const inChips = chips.flatMap((g) => g.ids);
    assert.sameMembers(inChips, ids);
    assert.equal(new Set(inChips).size, inChips.length, "a card in two chips");
    for (const g of chips)
      assert.deepEqual(
        g.ids,
        ids.filter((id) => g.ids.includes(id)),
        g.name,
      );
  });
});
