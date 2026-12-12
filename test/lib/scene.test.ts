// How the boss moves between the steps of a scene, and where he stands between mechanics.
import { assert, describe, test } from "vitest";
import { LANDED_FOR } from "../../src/lib/fight";
import { bossAfter, FACING_TANKS, facingNext, jumpsNext, LANDED_FACING, middleFacing } from "../../src/lib/scene";
import type { Boss, Fight, Scene } from "../../src/types";
import { ENGINE_FIGHTS } from "../fights";

/** A scene whose boss stands north for one step, then jumps south and faces it. */
const SCENE = {
  bossByStep: (n: number): Boss => (n < 1 ? { x: 50, y: 20, f: 0 } : { x: 50, y: 80, f: 180 }),
} as Scene;

test("he jumps next only when his next place is elsewhere", () => {
  assert.isTrue(jumpsNext(SCENE, 0));
  assert.isFalse(jumpsNext(SCENE, 1));
  assert.isFalse(jumpsNext({} as Scene, 0), "a scene with no moves has no jumps");
});

test("before a jump he turns to face where he jumps to", () => {
  const here: Boss = { x: 50, y: 20, f: 0 };
  assert.equal(facingNext(SCENE, 0, here).f, 180);
  assert.equal(facingNext(SCENE, 1, { x: 50, y: 80, f: 90 }).f, 90, "no jump: he stays as he is");
});

test("in the middle with no facing of his own, he faces the tanks, but south just after he lands there", () => {
  const f = { lines: [{ time: 10, name: "--middle--" }] } as Fight;
  assert.equal(middleFacing(f, 0), FACING_TANKS, "before the pull");
  assert.equal(middleFacing(f, 10), LANDED_FACING, "as he lands");
  assert.equal(middleFacing(f, 10 + LANDED_FOR - 0.1), LANDED_FACING);
  assert.equal(middleFacing(f, 10 + LANDED_FOR), FACING_TANKS, "once he can move");
});

describe.each(ENGINE_FIGHTS)("$id", (data) => {
  const fight = () => data.fullFight.build("H1", "K7Q2", data.fullFight.random);

  test("before the first mechanic ends he stands in the middle, facing no way", () => {
    const { si, boss } = bossAfter(fight(), 0);
    assert.equal(si, -1);
    assert.deepEqual(boss, { x: 50, y: 50, f: null });
  });

  test("after a mechanic, he is where it ended, from its last hit on", () => {
    const f = fight();
    const seg = f.segs[0];
    const end = seg.due[seg.due.length - 1];
    const after = bossAfter(f, end);
    assert.equal(after.si, 0);
    assert.equal(after.since, end);
  });
});
