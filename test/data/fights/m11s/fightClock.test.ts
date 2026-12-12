// M11S's own moments on the fight clock, read from its cactbot timeline and BossMod casts. The
// clock's rules for every fight are in test/lib/fight.test.ts.
import { describe, expect, test } from "vitest";
import { CROWN_STRIPS, TOWER_R, WALL_SECOND_FACING } from "../../../../src/data/fights/m11s/attacks";
import { WALL_INVULN_TANKS, WALL_TANKS } from "../../../../src/data/fights/m11s/mechanics/wall/plan";
import { cactbot, castStart } from "../../../../src/data/fights/m11s/sources";
import {
  activeSeg,
  answerFightStep,
  askFrom,
  CROWD_LINE,
  castsAhead,
  hitsGoneOff,
  LANDED_FOR,
  mechanicAt,
  mechanicsOf,
  newFightState,
  nextMechanic,
  previousMechanic,
  promptOf,
  seek,
  takeTethersShown,
  tethersResolved,
  tickFight,
  viewOf,
} from "../../../../src/lib/fight";
import { addVec, angOf, CENTER, dist } from "../../../../src/lib/geometry";
import { otherTank, ROLE_NAMES } from "../../../../src/lib/party";
import { partyRoutes } from "../../../../src/lib/partyRoute";
import { restOf } from "../../../../src/lib/rest";
import { correctRoute, runnerAt, showOf } from "../../../../src/lib/route";
import { FACING_TANKS, LANDED_FACING } from "../../../../src/lib/scene";
import type { Point, Role } from "../../../../src/types";
import { buildFight } from "../../../m11s";

const fight = () => buildFight("H1", "K7Q2");

test("the knockbacks are Flatliner and the towers of the Arena Split (twice) and of Arcadion Avalanche", () => {
  // The only moves that throw a player faster than they walk (test/lib/fight.test.ts).
  const thrown = fight()
    .segs.filter((seg) => seg.scene.steps.some((st) => st.knock))
    .map((seg) => seg.title);
  expect(thrown).toEqual(["Arena Split: Lineup", "Arena Split: First Towers", "Arena Split: Second Towers", "Arcadion Avalanche"]);
});

describe("where the fight is", () => {
  test("Heartbreak Kick asks once per set, at its first hit, and its tower stays until hit 7", () => {
    const f = fight();
    const si = f.segs.findIndex((seg) => seg.title === "Heartbreak Kick");
    const seg = f.segs[si];
    expect(seg.due).toEqual([cactbot("Heartbreak Kick 1"), cactbot("Heartbreak Kick 1", 2), cactbot("Heartbreak Kick 1", 3)]);
    expect(seg.scene.steps).toHaveLength(3);
    expect(seg.lastHits).toEqual([cactbot("Heartbreak Kick 5"), cactbot("Heartbreak Kick 6"), cactbot("Heartbreak Kick 7")]);
    // The next set shows only after the last hit of the one before.
    expect(showOf(seg, 1)).toBe(cactbot("Heartbreak Kick 5"));
    expect(showOf(seg, 2)).toBe(cactbot("Heartbreak Kick 6"));
    expect(activeSeg(f, cactbot("Heartbreak Kick 3", 3) + 0.3)).toBe(si);
    expect(activeSeg(f, cactbot("Heartbreak Kick 7") + 3)).toBe(si);
  });

  test("Heartbreak Kick on the clock: each tank holds the tower until the last hit of their set", () => {
    for (const role of ["MT", "OT", "H1"] as const) {
      const f = buildFight(role, "K7Q2");
      const si = f.segs.findIndex((seg) => seg.title === "Heartbreak Kick");
      const correct = correctRoute(f);
      const routes = partyRoutes(f, (i, j) => correct.find((x) => x.si === i && x.stepIndex === j) ?? null);
      const at = (who: Role, t: number): Point =>
        who === role ? runnerAt(correct, t, restOf(f, role)).at : runnerAt(routes.get(who) ?? [], t, restOf(f, who)).at;
      const inTower = (who: Role, t: number) => dist(at(who, t), CENTER) <= TOWER_R;
      for (const [set, tank] of (["MT", "OT"] as const).entries()) {
        const first = f.segs[si].due[set],
          last = f.segs[si].lastHits?.[set] ?? first;
        for (const t of [first, (first + last) / 2, last]) {
          expect(inTower(tank, t), `${role}: the ${tank} at ${t}`).toBe(true);
          expect(inTower(otherTank(tank), t), `${role}: the other tank at ${t}`).toBe(false);
          expect(inTower("H2", t), `${role}: H2 at ${t}`).toBe(false);
        }
      }
      // The last set: everyone in the tower until hit 7.
      const last = f.segs[si].lastHits?.[2] ?? 0;
      for (const who of ROLE_NAMES) expect(inTower(who, last), `${role}: ${who} at hit 7`).toBe(true);
    }
  });
});

describe("Great Wall of Fire, which a healer does not play", () => {
  // Seen on the live site as H1 with the code EMKW: Next went from the tornadoes to Orbital Omen.
  const h1 = () => buildFight("H1", "EMKW");

  test("Watch's mechanic row stops at both, between the mechanics around them", () => {
    const f = h1();
    const walls = mechanicsOf(f).filter((seg) => seg.title === "Great Wall of Fire");
    expect(walls.map((seg) => seg.from)).toEqual([1, 2].map((n) => castStart("GreatWallOfFireCast", "Great Wall of Fire (castbar)", n)));
    for (const wall of walls) {
      expect(f.segs).not.toContain(wall);
      const before = previousMechanic(f, wall.from);
      expect(before && nextMechanic(f, before)).toBe(wall);
      expect(mechanicAt(f, wall.from + 1)).toBe(wall);
    }
    expect(nextMechanic(f, walls[0])?.title).toBe("Orbital Omen");
  });

  test("the prompt says you do not resolve it, and asks nothing", () => {
    const s = newFightState("watch", h1(), { paused: true });
    const wall = mechanicsOf(s.fight).find((seg) => seg.title === "Great Wall of Fire");
    seek(s, (wall?.from ?? 0) + 1);
    expect(activeSeg(s.fight, s.time)).toBe(-1);
    expect(promptOf(s).text).toBe(CROWD_LINE);
  });

  test("the boss follows the MT: north, then the second line, then the MT's spot off it", () => {
    // Seen on the live site as H1 at EMKW, 4:19.6: his ring had no arrow.
    const mtFacing = (spot: Point) => angOf(addVec(spot, CENTER, -1));
    for (const role of ["H1", "MT", "OT"] as const) {
      const s = newFightState("watch", buildFight(role, "EMKW"));
      for (const [n, tanks] of [
        [1, WALL_INVULN_TANKS],
        [2, WALL_TANKS],
      ] as const) {
        const at = (t: number) => {
          tickFight(s, t - s.time, 1);
          return viewOf(s).boss?.f;
        };
        const [first, second, off] = [cactbot("Great Wall of Fire 1", n), cactbot("Great Wall of Fire 2", n), cactbot("Explosion 2", n)];
        const where = `${role}, Great Wall of Fire ${n}`;
        expect(at(first - 0.1), where).toBe(mtFacing(tanks[0].MT));
        expect(mtFacing(tanks[0].MT)).toBe(0);
        expect(at(first + 0.1), where).toBeCloseTo(mtFacing(tanks[1].MT));
        expect(mtFacing(tanks[1].MT)).toBeCloseTo(WALL_SECOND_FACING);
        expect(at(second + 0.1), where).toBeCloseTo(mtFacing(tanks[2].MT));
        expect(at(off - 0.2), where).toBeCloseTo(mtFacing(tanks[2].MT));
      }
    }
  });

  test("a tank plays it, and the OT's first one shows once, as the one they play", () => {
    for (const role of ["MT", "OT"] as const) {
      const f = buildFight(role, "EMKW");
      const walls = mechanicsOf(f).filter((seg) => seg.title === "Great Wall of Fire");
      expect(walls.length, role).toBe(2);
      for (const wall of walls) expect(f.segs, role).toContain(wall);
    }
  });
});

describe("the HUD", () => {
  test("a cast in view is the boss's own cast (BossMod: Boss->self, single-target) or a hit", () => {
    const s = newFightState("watch", fight());
    s.time = 44;
    const kind = (name: string) => castsAhead(s).find((m) => m.name === name)?.cast;
    expect(kind("Assault Evolved")).toBe(true);
    expect(kind("Assault Evolved 1")).toBe(false);
    s.time = 80;
    expect(kind("Cometite 1 drops")).toBe(true);
    expect(kind("Cometite 1")).toBe(false);
  });

  test("a hit goes off when a playing clock passes its time; a cast, a jump or a seek back does not", () => {
    const s = newFightState("watch", fight());
    s.time = 50.45;
    // Assault Evolved 1 hits at 50.4; the frame before was at 50.38.
    expect(hitsGoneOff(castsAhead(s), 50.38, 50.45).map((m) => m.name)).toEqual(["Assault Evolved 1"]);
    // The boss's cast, Assault Evolved, ends at 48.2: no flash.
    s.time = 48.25;
    expect(hitsGoneOff(castsAhead(s), 48.18, 48.25)).toEqual([]);
    // A jump of more than a second, or back in time, shows nothing go off.
    s.time = 50.45;
    expect(hitsGoneOff(castsAhead(s), 45, 50.45)).toEqual([]);
    expect(hitsGoneOff(castsAhead(s), 52, 50.45)).toEqual([]);
  });
});

test("Watch the Correct Moves shows Massive Meteor's stack from its first hit until its fifth", () => {
  const s = newFightState("watch", fight(), { paused: true });
  const si = s.fight.segs.findIndex((seg) => seg.title === "Massive Meteor");
  const seg = s.fight.segs[si];
  if (seg.firstHit == null) throw new Error("Massive Meteor has no first hit");
  expect(seg.firstHit).toBeLessThan(seg.due[0]);
  // A paused frame fills in the correct moves up to now.
  seek(s, seg.firstHit - 0.2);
  tickFight(s, 0, 1);
  expect(viewOf(s).showLast).toBe(false);
  for (const t of [seg.firstHit + 0.1, seg.due[0] - 0.1]) {
    seek(s, t);
    tickFight(s, 0, 1);
    const v = viewOf(s);
    expect(v.si).toBe(si);
    expect(v.showLast).toBe(true);
  }
});

test("Ultimate Trophy Weapons: each weapon shows on the arena from its spawn, one at a time", () => {
  for (const mode of ["run", "watch"] as const) {
    const s = newFightState(mode, fight(), { paused: true });
    const si = s.fight.segs.findIndex((seg) => seg.title === "Ultimate Trophy Weapons");
    const spawns = s.fight.segs[si].spawns;
    if (!spawns) throw new Error("Ultimate Trophy Weapons has no spawn times");
    const at = (t: number) => {
      seek(s, t);
      tickFight(s, 0, 1);
      return viewOf(s);
    };
    expect(at(s.fight.segs[si].from + 0.05).spawned).toBe(0);
    spawns.forEach((t, i) => {
      expect(at(t - 0.05).spawned, `just before weapon ${i + 1}`).toBe(i);
      const v = at(t + 0.05);
      expect(v.si).toBe(si);
      expect(v.spawned, `weapon ${i + 1}`).toBe(i + 1);
    });
  }
  // Other mechanics show their weapons by their own rule.
  const s = newFightState("run", fight(), { paused: true });
  expect(viewOf(s).spawned).toBeUndefined();
});

test("the lineup's arena splits when Flatliner goes off, in the run too", () => {
  for (const mode of ["watch", "run"] as const) {
    const s = newFightState(mode, fight(), { paused: true });
    const si = s.fight.segs.findIndex((seg) => seg.title === "Arena Split: Lineup");
    const flatliner = cactbot("Flatliner (split)");
    expect(s.fight.segs[si].due[0]).toBe(flatliner);
    for (const [t, split] of [
      [flatliner - 0.1, false],
      [flatliner + 0.1, true],
    ] as const) {
      seek(s, t);
      tickFight(s, 0, 1);
      const v = viewOf(s);
      expect(v.si).toBe(si);
      expect(v.scene.platforms !== undefined).toBe(split);
    }
  }
});

test("between mechanics, the boss stays on his last weapon until cactbot's --middle--", () => {
  for (const [title, n] of [
    ["Assault Evolved", 2],
    ["Void Stardust (Second Time)", 3],
  ] as const) {
    const s = newFightState("watch", fight(), { paused: true });
    const si = s.fight.segs.findIndex((seg) => seg.title === title);
    const seg = s.fight.segs[si];
    const middle = cactbot("--middle--", n);
    // Each frame fills in one correct move that the seek jumped over.
    const at = (t: number) => {
      seek(s, t);
      for (let i = 0; i < 5; i++) tickFight(s, 0, 1);
      return viewOf(s);
    };
    const last = at(seg.due[seg.due.length - 1] + 2.9).boss;
    if (!last) throw new Error(`${title}: no boss`);
    expect(last.x !== 50 || last.y !== 50, `${title} ends away from the middle`).toBe(true);
    const between = at(middle - 0.1);
    expect(between.si, `${title}: no mechanic just before --middle--`).toBe(-1);
    expect(between.boss, `${title}: he stays put`).toEqual(last);
    expect(at(middle + 0.1).boss, `${title}: in the middle after --middle--`).toMatchObject({ x: 50, y: 50 });
    expect(at(middle + 0.1).boss?.f, `${title}: he lands facing south`).toBe(LANDED_FACING);
    expect(at(middle + LANDED_FOR + 0.1).boss?.f, `${title}: then he turns to the tanks`).toBe(FACING_TANKS);
  }
});

test("in the run, an incorrect click keeps what was wrong there, for the answer card", () => {
  const s = newFightState("run", fight(), { paused: true });
  const si = s.fight.segs.findIndex((seg) => seg.title === "Arena Split: Fire Breath");
  const seg = s.fight.segs[si];
  for (let j = 0; j < seg.due.length - 1; j++) answerFightStep(s, si, null);
  // The gap between the platforms, at the lineup, while it is asked.
  s.time = askFrom(seg, seg.due.length - 1) + 0.1;
  expect(answerFightStep(s, si, [50, 95])?.kind).toBe("incorrect");
  expect(s.results[si].at(-1)?.why).toBe("That is not your platform.");
});

test("the full fight: the Void Stardust that ends in a stack puts its marker on a healer", () => {
  for (const code of ["K7Q2", "2FFV", "5MPA", "ZZ99"]) {
    const voids = buildFight("H1", code).segs.filter((seg) => seg.drills[0] === "m-void" || seg.drills[0] === "m-void-2");
    const marked = voids.filter((seg) => seg.scene.headMark && seg.scene.headMark.marker !== "spread");
    expect(marked, code).toHaveLength(1);
    expect(["H1", "H2"]).toContain(marked[0].scene.headMark?.on.label);
  }
});

test("Arcadion Avalanche: the boss faces the platform he grabs only from his cast start", () => {
  const s = newFightState("watch", fight(), { paused: true });
  const seg = s.fight.segs.find((x) => x.title === "Arcadion Avalanche");
  if (!seg?.turn) throw new Error("Arcadion Avalanche has no turn");
  const at = castStart("ArcadionAvalancheBoss1", "Arcadion Avalanche (castbar)");
  expect(seg.turn.at).toBe(at);
  // Before it he faces the tanks, toward no platform.
  seek(s, at - 0.5);
  expect(viewOf(s).boss?.f).toBe(FACING_TANKS);
  expect(seg.turn.f).not.toBe(FACING_TANKS);
  seek(s, at + 0.1);
  expect(viewOf(s).boss?.f).toBe(seg.turn.f);
});

test("Crown of Arcadia: its outer strips show from its cast start until the arena is whole", () => {
  const s = newFightState("watch", fight(), { paused: true });
  const from = castStart("CrownOfArcadia", "Crown of Arcadia", 3),
    whole = cactbot("Crown of Arcadia", 3);
  const strips = (t: number) => {
    seek(s, t);
    return (s.fight.platforms?.join?.overlays ?? []).every((o) => viewOf(s).scene.overlays.includes(o));
  };
  // Only the strip on the platform that stayed: the thrown one is gone.
  expect(s.fight.platforms?.join?.overlays).toEqual(CROWN_STRIPS.filter((_o, i) => ["west", "east"][i] !== s.fight.platforms?.gone?.side));
  expect(s.fight.platforms?.join?.overlays).toHaveLength(1);
  expect(strips(from - 0.1)).toBe(false);
  expect(strips(from + 0.1)).toBe(true);
  expect(strips(whole - 0.1)).toBe(true);
  expect(strips(whole + 0.1)).toBe(false);
});

test("Arcadion Avalanche: the platform he throws is gone from the slam until Crown of Arcadia", () => {
  const s = newFightState("watch", fight(), { paused: true });
  const gone = s.fight.platforms?.gone;
  if (!gone) throw new Error("no platform goes");
  expect(gone.from).toBe(cactbot("Arcadion Avalanche"));
  const at = (t: number) => {
    seek(s, t);
    return viewOf(s).scene.platforms?.gone;
  };
  expect(at(gone.from - 0.1)?.afterStep ?? 99).not.toBe(-1);
  expect(at(gone.from + 0.1)).toEqual({ side: gone.side, afterStep: -1 });
  expect(at(cactbot("Crown of Arcadia", 3) - 0.1)).toEqual({ side: gone.side, afterStep: -1 });
  expect(at(cactbot("Crown of Arcadia", 3) + 0.1)).toBeUndefined();
});

test("Meteorain: the tank tethers come at cactbot's tethers line and go as they hit, for every job type", () => {
  for (const role of ROLE_NAMES) {
    const s = newFightState("watch", buildFight(role, "K7Q2"), { paused: true });
    const at = (t: number) => {
      seek(s, t);
      return { shown: takeTethersShown(s), resolved: tethersResolved(s) };
    };
    for (const n of [1, 2]) {
      const from = cactbot("--tethers--", n),
        hit = cactbot("Foregone Fatality", n);
      expect(at(from - 0.1).shown, `${role} set ${n + 1}`).toBe(false);
      expect(at(from + 0.1), `${role} set ${n + 1}`).toEqual({ shown: true, resolved: false });
      expect(at(hit - 0.1).shown, `${role} set ${n + 1}`).toBe(true);
      expect(at(hit + 0.1), `${role} set ${n + 1}`).toEqual({ shown: false, resolved: true });
    }
  }
});

test("Meteorain: each rock lands, burns or cracks, and leaves on the clock, at its cactbot time", () => {
  const s = newFightState("watch", fight(), { paused: true });
  const rockAt = (t: number, [x, y]: Point) => {
    seek(s, t);
    return viewOf(s)
      .scene.overlays.filter((o) => o.t === "rock" && o.x === x && o.y === y)
      .at(-1);
  };
  const changes = s.fight.rocks ?? [];
  expect(changes).toHaveLength(18);
  for (const c of changes) {
    const drawn = rockAt(c.at + 0.05, c.rock);
    if (c.state === "whole") expect(drawn).toEqual({ t: "rock", x: c.rock[0], y: c.rock[1] });
    else expect(drawn).toMatchObject({ state: c.state });
    const v = viewOf(s);
    for (const o of c.overlays ?? []) expect(v.scene.overlays).toContainEqual(o);
  }
  // Each set lands with its Cosmic Kiss; a Line Stack (Fearsome Fireball) makes a rock burn until
  // it explodes (Explosion); each Shockwave cracks a rock of the SW row and clears the one before.
  // The last one leaves 3 seconds after the last Shockwave: the app's choice.
  expect(changes.map((c) => c.at)).toEqual([
    cactbot("Cosmic Kiss"),
    cactbot("Cosmic Kiss"),
    cactbot("Fearsome Fireball", 2),
    cactbot("Cosmic Kiss", 2),
    cactbot("Cosmic Kiss", 2),
    cactbot("Explosion", 3),
    cactbot("Fearsome Fireball", 3),
    cactbot("Cosmic Kiss", 3),
    cactbot("Cosmic Kiss", 3),
    cactbot("Explosion", 4),
    cactbot("Fearsome Fireball", 4),
    cactbot("Explosion", 5),
    cactbot("Shockwave"),
    cactbot("Shockwave", 2),
    cactbot("Shockwave", 2),
    cactbot("Shockwave", 3),
    cactbot("Shockwave", 3),
    cactbot("Shockwave", 3) + 3,
  ]);
});
