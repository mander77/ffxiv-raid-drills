// Where M11S's boss leaves the party to rest. The rest rules for every fight are in
// test/lib/rest.test.ts.
import { assert, test } from "vitest";
import { bossAfter } from "../../../../src/lib/scene";
import { buildFight } from "../../../m11s";

test("after some mechanic the boss stands off the middle, so the party rests around him there", () => {
  const f = buildFight("H1", "K7Q2");
  // Just after each mechanic's last hit, the boss stays where it left him.
  const away = f.segs.filter((seg) => {
    const { boss } = bossAfter(f, seg.due[seg.due.length - 1] + 1);
    return boss.x !== 50 || boss.y !== 50;
  }).length;
  assert.isAbove(away, 0, "the boss is off the middle after some mechanic");
});
