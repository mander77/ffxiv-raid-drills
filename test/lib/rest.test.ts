import { assert, test } from "vitest";
import { M11S } from "../../src/data/fights/m11s";
import { activeSeg } from "../../src/lib/fight";
import { angOf, dist } from "../../src/lib/geometry";
import { SLOT_NAMES } from "../../src/lib/party";
import { partyRoutes } from "../../src/lib/partyRoute";
import { restOf, restSpot } from "../../src/lib/rest";
import { correctRoute, runnerAt } from "../../src/lib/route";
import { bossAfter } from "../../src/lib/scene";
import type { Boss, Point, SlotName } from "../../src/types";
import { buildFight } from "../m11s";

const REACH = { hitbox: M11S.arena.hitbox, melee: M11S.arena.melee };
const TANKS: SlotName[] = ["MT", "OT"];
/** A mark is 4.8 units across: neighbours may overlap a little, but no closer than this. */
const MARKS_SHOW = 4.5;

/** How far round from the boss's front a spot is, in degrees: 0 in front, 180 directly behind. */
const offFront = (p: Point, boss: Boss): number => {
  const d = Math.abs(angOf([p[0] - boss.x, p[1] - boss.y]) - (boss.f ?? 0)) % 360;
  return d > 180 ? 360 - d : d;
};

const BOSSES: Boss[] = [
  { x: 50, y: 50, f: 0 },
  { x: 50, y: 50, f: null },
  { x: 50, y: 50, f: 90 },
  { x: 30, y: 65, f: 225 },
  { x: 72, y: 28, f: 135 },
];

test("the rest formation: the tanks in front of the boss, the six others on his back in max melee", () => {
  for (const boss of BOSSES) {
    const spots = SLOT_NAMES.map((who) => [who, restSpot(who, boss, REACH)] as const);
    for (const [who, p] of spots) {
      const r = dist(p, [boss.x, boss.y]);
      assert.isAbove(r, REACH.hitbox, `${who} stands outside his hitbox`);
      assert.isAtMost(r, REACH.melee, `${who} stands in his max melee`);
      if (TANKS.includes(who)) assert.isBelow(offFront(p, boss), 30, `${who} is in front of him`);
      else assert.isAbove(offFront(p, boss), 150, `${who} is directly behind him`);
    }
    for (let a = 0; a < spots.length; a++)
      for (let b = a + 1; b < spots.length; b++)
        assert.isAtLeast(dist(spots[a][1], spots[b][1]), MARKS_SHOW, `${spots[a][0]} and ${spots[b][0]} both show`);
    // Light party 1 on his left: the main tank and M1 are nearer his left than the off tank and M2.
    const left = (p: Point): number => angOf([p[0] - boss.x, p[1] - boss.y]);
    assert.notEqual(left(restSpot("M1", boss, REACH)), left(restSpot("M2", boss, REACH)));
  }
});

test("the rest formation turns and moves with the boss", () => {
  const at = (who: SlotName, boss: Boss): Point => restSpot(who, boss, REACH);
  for (const who of SLOT_NAMES) {
    // A quarter turn clockwise round the middle: (x, y) goes to (100 - y, x).
    const [x, y] = at(who, { x: 50, y: 50, f: 0 });
    const turned = at(who, { x: 50, y: 50, f: 90 });
    assert.closeTo(turned[0], 100 - y, 1e-9, `${who} turns with him`);
    assert.closeTo(turned[1], x, 1e-9, `${who} turns with him`);
    // A boss 20 units east: everyone 20 units east.
    const moved = at(who, { x: 70, y: 50, f: 0 });
    assert.closeTo(moved[0], x + 20, 1e-9, `${who} moves with him`);
    assert.closeTo(moved[1], y, 1e-9, `${who} moves with him`);
  }
});

test("in the full fight's quiet stretches each player rests around the boss where he stands", () => {
  const f = buildFight("H1", "K7Q2");
  let away = 0;
  for (const seg of f.segs) {
    // Just after the mechanic's last hit, the boss stays where it left him.
    const t = seg.due[seg.due.length - 1] + 1;
    const { boss } = bossAfter(f, t);
    if (boss.x !== 50 || boss.y !== 50) away++;
    for (const who of SLOT_NAMES) assert.deepEqual(restOf(f, who)(t).p, restSpot(who, boss, f.reach), `${seg.title}: ${who}`);
  }
  assert.isAbove(away, 0, "the boss is off the middle after some mechanic");
});

test("while the arena is split, nobody goes to rest in the gap between the platforms", () => {
  const platforms = M11S.arena.split?.platformX;
  if (!platforms) throw new Error("M11S splits the arena");
  const onPlatform = (p: Point): boolean => Object.values(platforms).some(([a, b]) => p[0] >= a - 0.5 && p[0] <= b + 0.5);
  for (const code of ["K7Q2", "5MPA", "ZZ99", "HECT"]) {
    const f = buildFight("H1", code);
    const correct = correctRoute(f);
    const routes = partyRoutes(f, (si, j) => correct.find((x) => x.si === si && x.j === j) ?? null);
    let quiet = 0;
    const split = f.platforms?.split;
    if (!split) throw new Error("M11S splits the arena");
    // The quiet seconds of the split: after a mechanic's last hit and before the arena joins.
    for (const seg of f.segs) {
      const end = seg.due[seg.due.length - 1];
      if (end < split[0] || end >= split[1]) continue;
      for (let t = end + 0.5; t < split[1]; t += 0.5) {
        if (activeSeg(f, t) >= 0) continue;
        quiet++;
        assert.isTrue(onPlatform(runnerAt(correct, t, restOf(f, "H1")).at), `${code} ${t}: you`);
        for (const [who, route] of routes)
          if (who !== "H1") assert.isTrue(onPlatform(runnerAt(route, t, restOf(f, who)).at), `${code} ${t}: ${who}`);
      }
    }
    assert.isAbove(quiet, 0, `${code}: the split has a quiet stretch`);
  }
});
