// The fight's times and sizes against its sources: the cactbot timeline and the BossMod module,
// as `npm run import:sources` wrote them into src/data/fights/m11s/source.gen.ts. Every time the app uses
// must be a cactbot line, the start of a cast that ends on one, or the end of a line that gives
// its duration. Every size must be BossMod's.
// A value that matches no source is listed below with the question for the owner, and the test
// checks that it still matches none, so the list stays true.
import { assert, test } from "vitest";
import { ABILITIES, ENRAGE } from "../../../../src/data/fights/m11s/abilities";
import * as ATTACKS from "../../../../src/data/fights/m11s/attacks";
import { LEARN_CARDS, TIMELINE_CARDS } from "../../../../src/data/fights/m11s/cards";
import { DRILLS } from "../../../../src/data/fights/m11s/drills";
import { buildFight, m11sChoices } from "../../../../src/data/fights/m11s/fight";
import {
  BOSSMOD_ABILITIES,
  BOSSMOD_ACTORS,
  BOSSMOD_ARENA_HALF,
  CACTBOT_LINES,
  CACTBOT_ULTIMATE_CALLS,
} from "../../../../src/data/fights/m11s/source.gen";
import { bossmod, cactbot, type LineName, ultimateSpawns } from "../../../../src/data/fights/m11s/sources";
import { TIMELINE } from "../../../../src/data/fights/m11s/timeline";
import { jumpTime } from "../../../../src/lib/fight";
import { READY_ROLES } from "../../../../src/lib/party";
import { jumpsNext } from "../../../../src/lib/scene";
import { nearClock } from "../../../../src/lib/time";

/** Two times closer than this are the same time: the sources write one decimal. */
const SAME = 0.05;

/** A cactbot line at t. */
const isLine = (t: number): boolean => CACTBOT_LINES.some((l) => Math.abs(l.t - t) < SAME);
/** The end of a cactbot line that gives its duration ("Massive Meteor x5": its last hit). */
const isLineEnd = (t: number): boolean => CACTBOT_LINES.some((l) => "duration" in l && Math.abs(l.t + l.duration - t) < SAME);
/** The start of a BossMod cast that ends on a cactbot line of the same ability, at t. */
const isCastStart = (t: number): boolean =>
  CACTBOT_LINES.some((l) =>
    Object.values(BOSSMOD_ABILITIES).some(
      (a) => a.cast > 0 && (l.ids as readonly string[]).includes(a.id) && Math.abs(l.t - a.cast - t) < SAME,
    ),
  );
/** Every time as text (such as "0:11"), to the nearest second, that a cactbot line gives. */
const LINE_CLOCKS = new Set(CACTBOT_LINES.map((l) => nearClock(l.t)));

/** When a mechanic appears on the arena, where it is not a cactbot line or a cast start: no line
    comes between the mechanic before it and its own first hit. A question for the owner. */
const SCENE_STARTS = [106];
/** The times such as "0:11" in a line of text. */
const clocks = (line: string): string[] => line.match(/\b\d{1,2}:\d\d\b/g) ?? [];

/** Every full fight the choices can make: each Raw Steel Trophy weapon and each Fireball. */
function everyFight() {
  return READY_ROLES.flatMap((role) =>
    (["axe", "scythe"] as const).flatMap((raw) =>
      (["two", "four"] as const).map((fireball) => buildFight(role, "ABCD", m11sChoices({ raw, fireball }))),
    ),
  );
}

test("the generated file has the fight from the pull to the enrage", () => {
  assert.isAbove(CACTBOT_LINES.length, 100);
  CACTBOT_LINES.forEach((l, i) => {
    assert.isAtLeast(l.t, i ? CACTBOT_LINES[i - 1].t : 0, `${l.name}: lines in time order`);
  });
  assert.equal(ENRAGE, CACTBOT_LINES.find((l) => l.name === "Heartbreaker (Enrage)")?.t);
  assert.isAtMost(CACTBOT_LINES[CACTBOT_LINES.length - 1].t - ENRAGE, 0.5, "nothing comes after the enrage");
});

test("every ability in the ability list is at a cactbot line", () => {
  for (const a of ABILITIES) assert.ok(isLine(a.time), `${a.name} at ${a.time}`);
});

test("every timeline line, hit and turn of the full fight is at a cactbot line, a cast start or a line's end", () => {
  for (const f of everyFight()) {
    for (const e of f.lines) assert.ok(isLine(e.time) || isCastStart(e.time) || isLineEnd(e.time), `${e.name} at ${e.time}`);
    for (const seg of f.segs) {
      for (const d of seg.due) assert.ok(isLine(d) || isCastStart(d) || isLineEnd(d), `${seg.title}: a hit at ${d}`);
      if (seg.turn) assert.ok(isCastStart(seg.turn.at), `${seg.title}: the turn at ${seg.turn.at}`);
      if (seg.firstHit != null) assert.ok(isLine(seg.firstHit), `${seg.title}: the first hit at ${seg.firstHit}`);
      const known = isLine(seg.from) || isCastStart(seg.from) || isLineEnd(seg.from);
      assert.ok(known || SCENE_STARTS.includes(seg.from), `${seg.title}: appears at ${seg.from}`);
    }
    const split = f.platforms?.split;
    assert.ok(split && isLine(split[0]) && isLine(split[1]), "the arena split starts and ends at cactbot lines");
  }
});

test("the boss lands on each weapon at a cactbot jump line, before that weapon hits", () => {
  const jumpLines = CACTBOT_LINES.filter((l) => l.name.startsWith("--jump"));
  for (const f of everyFight())
    for (const seg of f.segs)
      seg.due.forEach((d, j) => {
        const at = jumpTime(seg, j);
        // Every step where the boss moves to a new spot has a jump time.
        if (jumpsNext(seg.scene, j)) assert.isDefined(at, `${seg.title}, step ${j + 1}: the boss jumps, so it needs a jump time`);
        if (at === undefined) return;
        assert.ok(
          jumpLines.some((l) => Math.abs(l.t - at) < SAME),
          `${seg.title}, step ${j + 1}: the jump at ${at} is a cactbot "--jump--" line`,
        );
        assert.isBelow(at, d, `${seg.title}, step ${j + 1}: he lands before the weapon hits`);
      });
});

test("Ultimate Trophy Weapons: each weapon spawns its cactbot call before its hit, one at a time", () => {
  const spawns = ultimateSpawns();
  assert.lengthOf(spawns, 6);
  // cactbot's trigger: the call comes "delay" after the spawn and counts down "duration" to the hit.
  spawns.forEach((t, i) => {
    const { delay, duration } = CACTBOT_ULTIMATE_CALLS[i];
    assert.closeTo(t + delay + duration, cactbot(`Weapon ${i + 1}` as LineName, i < 3 ? 3 : 1), SAME, `weapon ${i + 1}`);
  });
  // Worked out by hand from the pinned trigger and timeline: one spawn every 4 seconds.
  assert.deepEqual(spawns, [185.8, 189.8, 193.8, 197.8, 201.8, 205.8]);
  assert.isAbove(spawns[0], cactbot("Ultimate Trophy Weapons"), "after the cast");
  for (const f of everyFight()) {
    const seg = f.segs.find((x) => x.title === "Ultimate Trophy Weapons");
    assert.deepEqual(seg?.spawns, spawns, "the full fight spawns them at these times");
    seg?.due.forEach((d, i) => {
      assert.isBelow(spawns[i], d, `weapon ${i + 1} spawns before its hit`);
    });
  }
});

test("Massive Meteor appears when its cast starts, not when the cast ends", () => {
  const cast = BOSSMOD_ABILITIES.MassiveMeteorBoss;
  const end = CACTBOT_LINES.find((l) => l.name === "Massive Meteor (castbar)");
  assert.ok(end, "cactbot has the cast's end");
  for (const f of everyFight()) {
    const seg = f.segs.find((s) => s.title === "Massive Meteor");
    assert.ok(seg, "the full fight has Massive Meteor");
    assert.closeTo(seg.from, end.t - cast.cast, SAME);
  }
});

test("each scene start that matches no source is still a question for the owner", () => {
  for (const t of SCENE_STARTS) assert.notOk(isLine(t) || isCastStart(t), `${t} is a source time now: use it`);
});

test("every time the text shows is a cactbot line, to the nearest second", () => {
  const texts: [string, string][] = [];
  for (const role of READY_ROLES) {
    for (const row of TIMELINE) for (const line of [row.time, ...row.job(role)]) texts.push([row.name, line]);
    for (const c of [...LEARN_CARDS, ...TIMELINE_CARDS]) {
      const q = c.build(role);
      for (const line of [c.time, q.prompt, ...q.options.map((o) => o.text), ...q.why, ...q.rule]) texts.push([c.id, line]);
    }
    for (const m of DRILLS) texts.push([m.id, m.time]);
  }
  assert.isAbove(texts.length, 200, "the test reads the text");
  for (const [where, line] of texts) for (const t of clocks(line)) assert.ok(LINE_CLOCKS.has(t), `${where}: ${t}`);
});

test("each attack size is BossMod's, and one size stands for each group of attacks", () => {
  const yalms = (u: number): number => u / 2.5;
  assert.equal(BOSSMOD_ARENA_HALF * 2, 40, "the arena is 40 yalms across, 100 units in this app");
  assert.equal(yalms(ATTACKS.HITBOX), BOSSMOD_ACTORS.Boss.radius);
  const same = (size: number, names: (keyof typeof BOSSMOD_ABILITIES)[], field: "range" | "width") => {
    for (const n of names) assert.equal(size, Reflect.get(bossmod(n), field), `${n} ${field}`);
  };
  same(
    yalms(ATTACKS.SPREAD_R),
    ["RawSteelAxeImpact", "CometSpread", "CrushingCometStack", "EyeOfTheHurricane", "MassiveMeteorStack"],
    "range",
  );
  same(yalms(ATTACKS.TOWER_R), ["ExplosionTower", "CosmicKissEcliptic", "WeightyImpact", "HeartbreakKickTower"], "range");
  same(yalms(ATTACKS.lineStack([50, 50], [0, 50]).w), ["FearsomeFireballCharge", "TwoWayFireball", "FourWayFireball"], "width");
  assert.equal(ATTACKS.ORBITAL_LANE * 4, 100, "four Orbital Omen lanes span the arena");
});
