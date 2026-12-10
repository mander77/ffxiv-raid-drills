import { assert, describe, test } from "vitest";
import { READY_ROLES } from "../../src/lib/party";
import { drillFor } from "../../src/lib/practice";
import { choicesText, mechanicLink, momentText, parseChoices, playerLink } from "../../src/lib/watch";
import type { Fight, FightData } from "../../src/types";
import { CODES } from "../codes";
import { ENGINE_FIGHTS, MANY_FIGHTS_TIMEOUT } from "../fights";
import { TEST_FIGHT } from "../fixtures/testFight";

/** The fight's data with its builder cached by role, code and picks: mechanicLink builds the same
    few fights for every drill, and the test builds each link's fight once more to check it. */
function withCachedBuild(data: FightData): FightData {
  const built = new Map<string, Fight>();
  const build: FightData["fullFight"]["build"] = (role, code, choices) => {
    const key = `${role} ${code} ${choicesText(data.fullFight.rows, choices)}`;
    const fight = built.get(key) ?? data.fullFight.build(role, code, choices);
    built.set(key, fight);
    return fight;
  };
  return { ...data, fullFight: { ...data.fullFight, build } };
}

test("the player's address holds its code, its picks and the moment", () => {
  assert.equal(playerLink(TEST_FIGHT, "K7Q2", {}), "/watch/K7Q2");
  assert.equal(playerLink(TEST_FIGHT, "K7Q2", {}, 48.24), "/watch/K7Q2?t=48.2");
});

test("a moment in the address is in seconds, to a tenth", () => {
  assert.equal(momentText(48.24), "48.2");
  assert.equal(momentText(90), "90");
});

describe.each(ENGINE_FIGHTS)("$id", (data) => {
  test("picks set in a link come back from it; picks on random stay out", () => {
    const [row] = data.fullFight.rows;
    if (!row) return;
    const set = { ...data.fullFight.random, [row.key]: row.options[0][0] };
    assert.equal(choicesText(data.fullFight.rows, data.fullFight.random), "");
    assert.deepEqual(parseChoices(data, choicesText(data.fullFight.rows, set)), set);
  });

  // The link from a Practice mechanic must open a fight that has that mechanic, paused where it
  // starts, for every role that plays it, whatever your saved picks: a Ranged tester's random
  // fight once left out the mechanic they had just practiced.
  test(
    "every Practice mechanic opens in a fight that has it, where it starts",
    () => {
      const cached = withCachedBuild(data);
      const { rows, random } = cached.fullFight;
      /** Saved picks to start from: all random, then every pick set at once, to its first value,
          its second, and on (a pick with fewer values keeps its last), so each value of each pick
          is saved once, with the others set too. */
      const most = Math.max(0, ...rows.map((r) => r.options.length));
      const saved = [
        random,
        ...Array.from({ length: most }, (_, k) =>
          Object.fromEntries(rows.map((r) => [r.key, r.options[Math.min(k, r.options.length - 1)][0]])),
        ),
      ];
      for (const role of READY_ROLES)
        for (const drill of data.drills.filter((d) => drillFor(d, role)))
          for (const [k, mine] of saved.entries()) {
            const code = CODES[k % CODES.length];
            const where = `${drill.id} as ${role}, code ${code}, saved ${choicesText(rows, mine) || "random"}`;
            const link = mechanicLink(cached, role, drill.id, code, mine);
            assert.isDefined(link, where);
            const m = link?.match(/^\/watch\/(\w+)(?:\/([^?]+))?\?t=([\d.]+)$/);
            assert.isNotNull(m, `${where}: ${link}`);
            if (!m) continue;
            const fight = cached.fullFight.build(role, m[1], m[2] ? parseChoices(data, m[2]) : random);
            const seg = fight.segs.find((s) => s.drills.includes(drill.id));
            assert.isDefined(seg, `${where}: ${link}`);
            assert.closeTo(Number(m[3]), seg?.from ?? -1, 0.05, `${where}: ${link}`);
          }
    },
    MANY_FIGHTS_TIMEOUT,
  );
});
