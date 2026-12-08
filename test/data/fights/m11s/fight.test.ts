import { assert } from "vitest";
import { ABILITIES } from "../../../../src/data/fights/m11s/abilities";
import { ATTACK, busterPieces, floorAttacks } from "../../../../src/data/fights/m11s/attacks";
import { DRILLS, drillById } from "../../../../src/data/fights/m11s/drills";
import { buildFight, CHOICE_ROWS, RANDOM } from "../../../../src/data/fights/m11s/fight";
import { bossmod, cactbot, castStart, type LineName } from "../../../../src/data/fights/m11s/sources";
import { buildHits } from "../../../../src/lib/fightBuild";
import { angOf, inZone, rotZone, zoneCenter } from "../../../../src/lib/geometry";
import { partyOf, READY_ROLES } from "../../../../src/lib/party";
import { clock, sec } from "../../../../src/lib/time";
import type { Point, StepResult, TankSpots } from "../../../../src/types";
import { eachFight, MANY_FIGHTS_TIMEOUT } from "../../../fights";
import { fightTest as test } from "../../../m11sCodes";

test("clock and sec turn fight times both ways", () => {
  assert.equal(sec("1:24"), 84);
  assert.equal(clock(84), "1:24");
  assert.equal(clock(sec("0:05")), "0:05");
  // The seconds round down, so a time just before a full minute never shows as ":60".
  assert.equal(clock(119.6), "1:59");
  assert.equal(clock(659.6), "10:59");
});

test("every mechanic has one hit time per step, in order, inside the fight", { timeout: MANY_FIGHTS_TIMEOUT }, ({ fights }) => {
  for (const s of READY_ROLES)
    eachFight(fights(s), (f) => {
      let prevFrom = -1;
      for (const seg of f.segs) {
        assert.equal(seg.due.length, seg.scene.steps.length, `${seg.title}: one hit time per step`);
        assert.isAbove(seg.from, prevFrom, `${seg.title}: mechanics in fight order`);
        seg.due.forEach((d, j) => {
          assert.isAbove(d, j ? seg.due[j - 1] : seg.from - 0.01, `${seg.title}: hit times in order`);
        });
        assert.isBelow(seg.due[seg.due.length - 1], f.end, `${seg.title}: before the end`);
        prevFrom = seg.from;
      }
    });
});

test("the fights these tests build reach every value of every pick, for every role", { timeout: MANY_FIGHTS_TIMEOUT }, ({ fights }) => {
  for (const s of READY_ROLES)
    for (const row of CHOICE_ROWS) {
      // A pick for some job types only (the Ecliptic puddles) is fixed for the others.
      if ("jobTypes" in row && !row.jobTypes.some((r) => r === partyOf(s).jobType)) continue;
      const seen = new Set(fights(s).map((c) => c.fight.picks[row.key]));
      assert.sameMembers(
        [...seen],
        row.options.map(([v]) => v),
        `${s}: ${row.label}`,
      );
    }
});

test("no full-fight scene marks your own role: the moving marker is you", { timeout: MANY_FIGHTS_TIMEOUT }, ({ fights }) => {
  for (const s of READY_ROLES)
    eachFight(fights(s), (f) => {
      for (const seg of f.segs) {
        const drawn = [...seg.scene.overlays, ...seg.scene.steps.flatMap((st) => [...(st.cue ?? []), ...(st.reveal ?? [])])];
        assert.isFalse(
          drawn.some((o) => o.t === "mark" && o.label === s),
          `${seg.title}: a mark for ${s}`,
        );
      }
    });
});

test("Practice's second towers still mark where you ended the last round", () => {
  for (const s of READY_ROLES) {
    const scene = drillById("m-split-towers2").build(s, null);
    assert.isTrue(scene?.overlays.some((o) => o.t === "mark" && o.label === s));
  }
});

test("every click is due on a timeline line, and the lines run in time order", { timeout: MANY_FIGHTS_TIMEOUT }, ({ fights }) => {
  eachFight(fights("H1"), (f) => {
    f.lines.forEach((e, j) => {
      assert.isAtLeast(e.t, j ? f.lines[j - 1].t : 0, e.name);
    });
    for (const seg of f.segs)
      for (const d of seg.due)
        assert.ok(
          f.lines.some((e) => Math.abs(e.t - d) < 0.05),
          `${seg.title}: nothing on the timeline at ${d}`,
        );
  });
});

test("the boss turns to the first weapon when his cast starts, at least 6 seconds before the hit", { timeout: MANY_FIGHTS_TIMEOUT }, ({
  fights,
}) => {
  eachFight(fights("H1"), (f) => {
    const set1 = f.segs.find((seg) => seg.title === "Assault Evolved"),
      set2 = f.segs.find((seg) => seg.title.startsWith("Void Stardust into"));
    if (!set1?.turn || !set2?.turn) throw new Error("both Assault Evolved sets need a turn time");
    assert.closeTo(set1.turn.at, 42.2, 0.05, "first set: 0:48.2 minus the 6.0 s cast");
    assert.closeTo(set2.turn.at, 86.7, 0.05, "second set: 1:32.7 minus the 6.0 s cast");
    assert.isAtLeast(set1.due[0] - set1.turn.at, 6, "time to react before the first hit");
    assert.isAtLeast(set2.due[5] - set2.turn.at, 6, "time to react before the first weapon of the second set");
    assert.equal(set1.turn.f, set1.scene.bossByStep?.(0).f, "he faces the first weapon of the first set");
  });
});

test("every drill has a place on the fight clock", { timeout: MANY_FIGHTS_TIMEOUT }, ({ fights }) => {
  const ids = new Set(DRILLS.map((m) => m.id)),
    seen = new Set<string>();
  // A tank plays every drill but Ecliptic Stampede's puddles, which a healer plays.
  // Two-way and Four-way Fireball take turns from fight to fight, so check over many fights.
  for (const s of ["H1", "MT"] as const)
    eachFight(fights(s), (f) => {
      for (const id of f.segs.flatMap((seg) => seg.drills)) {
        assert.ok(ids.has(id), `the fight names a drill that does not exist: ${id}`);
        seen.add(id);
      }
    });
  for (const m of DRILLS) assert.ok(seen.has(m.id), `${m.title} has no place in the fight`);
});

test("the arena is split from Flatliner until the Crown of Arcadia that joins it", () => {
  const f = buildFight("H1");
  const split = f.platforms?.split;
  if (!split) throw new Error("M11S splits the arena");
  assert.deepEqual(
    split.map((t) => f.lines.find((e) => Math.abs(e.t - t) < 0.05)?.name),
    ["Flatliner", "Crown of Arcadia"],
  );
  for (const seg of f.segs) {
    // A scene that splits the arena at one of its hits (Flatliner, in the lineup) splits it then.
    const after = seg.scene.platforms?.splitAfter;
    const splits = after === undefined ? seg.from : seg.due[after];
    assert.equal(
      seg.scene.platforms !== undefined,
      splits >= split[0] && splits < split[1],
      `${seg.title}: split arena only between Flatliner and the Crown`,
    );
  }
});

test("the second Raw Steel Trophy and the second Void Stardust go the other way", { timeout: MANY_FIGHTS_TIMEOUT }, ({ fights }) => {
  eachFight(fights("H1"), (f) => {
    const raw = f.segs.filter((seg) => seg.title.startsWith("Raw Steel Trophy")).map((seg) => seg.title.split(": ")[1]);
    assert.sameMembers(raw, ["Axe", "Scythe"]);
    const first = f.segs.find((seg) => seg.title.startsWith("Void Stardust into"))?.scene.steps[4].question ?? "";
    const again = f.segs.find((seg) => seg.title === "Void Stardust (Second Time)")?.scene.steps[3].question ?? "";
    assert.notEqual(/Comet/.test(first), /Comet/.test(again), "one spread and one stack");
  });
});

test("Raw Steel Trophy: the casts list each weapon's tank hit, and the hits mark it as Tank Damage", () => {
  for (const raw of ["axe", "scythe"] as const) {
    const f = buildFight("H1", undefined, { ...RANDOM, raw });
    const names = f.lines.map((e) => e.name);
    assert.include(names, "Raw Steel (Axe)");
    assert.include(names, "Raw Steel x2 (Scythe)");
    const tank = buildHits(ABILITIES, f.lines).filter((h) => h.name === "Raw Steel");
    assert.lengthOf(tank, 2, `${raw} first: both Raw Steel rows`);
    for (const h of tank) assert.equal(h.cat, "tank");
  }
});

test("Watch the Correct Moves: the spot it clicks is correct for every step", { timeout: MANY_FIGHTS_TIMEOUT }, ({ fights }) => {
  for (const s of READY_ROLES)
    eachFight(fights(s), (f) => {
      for (const seg of f.segs) {
        const results: StepResult[] = [];
        seg.scene.steps.forEach((st, j) => {
          const base = st.zoneFrom ? st.zoneFrom(results) : st.zone;
          if (!base) throw new Error(`${seg.title}: step ${j + 1} has no zone`);
          const zone = rotZone(base, seg.quarterTurns),
            p = zoneCenter(zone);
          assert.ok(inZone(p, zone), `${seg.title}: step ${j + 1}`);
          results.push({ spot: p, correct: true, zone, drop: st.drop ? p : null });
        });
      }
    });
});

test("no two mechanics run at once: each one's last click is due before the next one starts", { timeout: MANY_FIGHTS_TIMEOUT }, ({
  fights,
}) => {
  for (const s of ["H1", "H2"] as const)
    eachFight(fights(s), (f) => {
      f.segs.slice(1).forEach((seg, k) => {
        const prev = f.segs[k];
        assert.isAtMost(Math.max(...prev.due), seg.from, `${prev.title} runs into ${seg.title}`);
      });
    });
});

test("the second Great Wall of Fire goes 45 degrees clockwise", () => {
  const boss: Point = [50, 50];
  const tanks: TankSpots = { MT: [50, 30], OT: [50, 20] };
  const cases: Array<[string, number]> = [
    ["Great Wall of Fire #1", 0],
    ["Great Wall of Fire #2 + line dodge", 45],
  ];
  for (const [name, facing] of cases) {
    const line = busterPieces(name, boss, tanks).find((o) => o.t === "band");
    if (line?.t !== "band") throw new Error(`${name} has no line`);
    assert.closeTo(angOf([line.x2 - line.x, line.y2 - line.y]), facing, 0.01, name);
  }
});

test("each Great Wall of Fire fire trail is on the floor while it casts, on the line its wall hit", () => {
  const boss: Point = [50, 50];
  const trail = bossmod("WallExplosion");
  for (const n of [1, 2]) {
    const cases: Array<[LineName, number]> = [
      ["Explosion 1", 0],
      ["Explosion 2", 45],
    ];
    for (const [line, facing] of cases) {
      const from = castStart("WallExplosion", line, n),
        to = cactbot(line, n);
      assert.isEmpty(
        floorAttacks(from - 0.1, boss).filter((o) => o.t === "band" && Math.abs(angOf([o.x2 - o.x, o.y2 - o.y]) - facing) < 0.01),
        `${line} ${n} before its cast`,
      );
      const on = floorAttacks((from + to) / 2, boss);
      assert.lengthOf(on, 1, `${line} ${n} while it casts`);
      const band = on[0];
      if (band?.t !== "band") throw new Error("not a line");
      assert.closeTo(angOf([band.x2 - band.x, band.y2 - band.y]), facing, 0.01);
      assert.closeTo(band.w, ATTACK.yalms(trail.width), 0.01);
      assert.isEmpty(
        floorAttacks(to, boss).filter((o) => o.t === "band" && Math.abs(angOf([o.x2 - o.x, o.y2 - o.y]) - facing) < 0.01),
        `${line} ${n} after it goes off`,
      );
    }
  }
});
