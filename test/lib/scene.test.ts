// How the boss moves between the steps of a scene, and where he stands between mechanics.
import { assert, describe, test } from "vitest";
import { bossAfter, facingAt, facingNext, jumpsNext } from "../../src/lib/scene";
import type { Boss, Fight, FightSeg, Scene } from "../../src/types";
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

/** A mechanic that ends with its last hit at `end`, the boss standing at `boss`. */
const seg = (end: number, boss: Boss | null) => ({ due: [end], scene: { boss }, quarterTurns: 0 }) as unknown as FightSeg;

/** He stands north facing east, jumps back to the middle at 12 s, plays a mechanic that gives no
    facing, then a crowd mechanic turns him. */
const FIGHT = {
  lines: [{ time: 12, name: "--middle--" }],
  segs: [seg(5, { x: 50, y: 20, f: 90 }), seg(20, { x: 50, y: 50, f: null })],
  crowd: [seg(30, { x: 50, y: 50, f: 200 })],
} as unknown as Fight;

test("with no facing of his own, he keeps the facing the last mechanic left him", () => {
  assert.equal(facingAt(FIGHT, 0), 0, "before any mechanic: north, when the fight gives no pull facing");
  assert.equal(facingAt({ ...FIGHT, pullFacing: 270 }, 0), 270, "else the MT, where the fight says");
  assert.equal(facingAt(FIGHT, 5), 90);
  assert.equal(facingAt(FIGHT, 13), 90, "a jump back to the middle keeps it");
  assert.equal(facingAt(FIGHT, 25), 90, "a mechanic that gives none keeps it");
  assert.equal(facingAt(FIGHT, 30), 200, "a crowd mechanic gives one too");
  assert.equal(facingAt(FIGHT, 30, false), 90, "unless it is left out");
});

test("back in the middle he keeps his facing; the formation does not turn for a crowd mechanic", () => {
  assert.deepEqual(bossAfter(FIGHT, 10), { si: 0, boss: { x: 50, y: 20, f: 90 }, since: 5 }, "on his place before the jump");
  assert.deepEqual(bossAfter(FIGHT, 13), { si: 0, boss: { x: 50, y: 50, f: 90 }, since: 12 });
  assert.deepEqual(bossAfter(FIGHT, 31), { si: 1, boss: { x: 50, y: 50, f: 90 }, since: 20 });
});

describe.each(ENGINE_FIGHTS)("$id", (data) => {
  const fight = () => data.fullFight.build("H1", "K7Q2", data.fullFight.random);

  test("before the first mechanic ends he stands in the middle, facing the MT as the fight says", () => {
    const { si, boss } = bossAfter(fight(), 0);
    assert.equal(si, -1);
    assert.deepEqual(boss, { x: 50, y: 50, f: data.fullFight.pullFacing ?? 0 });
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
