// The catalogue of fights (src/data/fights/index.ts): its light entries name the same fights as
// their data, and each fight's data loads once.
import { assert, test, vi } from "vitest";
import { FIGHTS, type FightEntry, fightById, loadEveryFight, loadFight } from "../../../src/data/fights";
import type { FightData } from "../../../src/data/fights/types";
import { FIGHT_DATA } from "../../fights";

test("each entry has the id and the names of the fight its load gives", () => {
  assert.equal(FIGHT_DATA.length, FIGHTS.length);
  FIGHTS.forEach((entry, i) => {
    assert.equal(FIGHT_DATA[i].id, entry.id);
    assert.deepEqual(FIGHT_DATA[i].info, entry.info);
  });
});

test("the ids are distinct, and an id finds its entry", () => {
  assert.equal(new Set(FIGHTS.map((f) => f.id)).size, FIGHTS.length);
  for (const f of FIGHTS) assert.equal(fightById(f.id), f);
  assert.isUndefined(fightById("nope"));
  assert.isUndefined(fightById(undefined));
});

test("a fight loads once: every call gives the same promise, and its data once loaded", async () => {
  const entry = FIGHTS[0];
  assert.equal(loadFight(entry), loadFight(entry));
  const data = await loadFight(entry);
  assert.equal(data.id, entry.id);
  assert.equal(loadEveryFight(), loadEveryFight());
  assert.deepEqual(await loadEveryFight(), FIGHT_DATA);
});

test("a fight whose load fails loads again on the next call", async () => {
  const data = FIGHT_DATA[0];
  const load = vi.fn<() => Promise<FightData>>().mockRejectedValueOnce(new Error("no such file")).mockResolvedValue(data);
  const entry: FightEntry = { ...FIGHTS[0], id: "retry", load };
  const first = loadFight(entry);
  await first.then(
    () => assert.fail("the first load fails"),
    () => {},
  );
  const second = loadFight(entry);
  assert.notEqual(second, first);
  assert.equal(await second, data);
  assert.equal(loadFight(entry), second, "a load that worked is kept");
  assert.equal(load.mock.calls.length, 2);
});
