// How the boss moves between the steps of a scene, and where he stands between mechanics.
import { assert, test } from "vitest";
import { bossAfter, facingNext, jumpsNext } from "../../src/lib/scene";
import type { Boss, Scene } from "../../src/types";
import { buildFight } from "../m11s";

/** A scene whose boss stands north for one step, then jumps south and faces it. */
const SCENE = {
  bossAt: (n: number): Boss => (n < 1 ? { x: 50, y: 20, f: 0 } : { x: 50, y: 80, f: 180 }),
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

test("before the first mechanic ends he stands in the middle, facing no way", () => {
  const fight = buildFight("H1", "K7Q2");
  const { si, boss } = bossAfter(fight, 0);
  assert.equal(si, -1);
  assert.deepEqual(boss, { x: 50, y: 50, f: null });
});

test("after a mechanic, he is where it ended, from its last hit on", () => {
  const fight = buildFight("H1", "K7Q2");
  const seg = fight.segs[0];
  const end = seg.due[seg.due.length - 1];
  const after = bossAfter(fight, end);
  assert.equal(after.si, 0);
  assert.equal(after.since, end);
});
