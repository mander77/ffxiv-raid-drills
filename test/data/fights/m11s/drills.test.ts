import { assert, test } from "vitest";
import {
  ATTACK,
  fireBreath,
  HITBOX,
  isStretched,
  LINE_STACK_HALF,
  MELEE_R,
  PLATFORM_X,
  PORTAL_LINE_X,
  ROCK_GAP,
  TORNADO_R,
  TOWER_KNOCKBACK,
  TOWER_R,
  wrathLine,
} from "../../../../src/data/fights/m11s/attacks";
import { DRILLS } from "../../../../src/data/fights/m11s/drills";
import { DANCE_LINES, DANCE_PAIRS } from "../../../../src/data/fights/m11s/mechanics/dance";
import {
  ECL_CORNERS,
  eclFourWayScene,
  eclipticFreeScene,
  eclipticScene,
  eclPlanFor,
  eclStarts,
  eclTwoWayScene,
  eclWallOf,
  meleeEclScene,
  tankEclScene,
} from "../../../../src/data/fights/m11s/mechanics/ecliptic";
import { METEOR_ROCKS } from "../../../../src/data/fights/m11s/mechanics/meteorain";
import {
  avalancheScene,
  firstTowersScene,
  lineupPlan,
  portalAt,
  randomSplit,
  roundPair,
  SPLIT_BACK,
  SPLIT_INNER,
  SPLIT_TOWER,
  type SplitEnd,
  type SplitHalf,
  type SplitSide,
  splitRound,
  splitTowers,
} from "../../../../src/data/fights/m11s/mechanics/split";
import { buildOrbital, cometSpread, nextPuddle, voidAgain, voidIntoWeapons } from "../../../../src/data/fights/m11s/mechanics/void";
import {
  assaultScene,
  buildAssault,
  buildAssault2,
  buildUltimate,
  GUST_CONES,
  type JumpSet,
  TORNADO_BAITS,
  ultimateScene,
} from "../../../../src/data/fights/m11s/mechanics/weapons";
import { bossmod } from "../../../../src/data/fights/m11s/sources";
import { WAYMARKS } from "../../../../src/lib/arenaView";
import { angOf, attackHits, dist, inPoly, inZone, stepZone, zoneCenter } from "../../../../src/lib/geometry";
import { partyOf, READY_SLOTS } from "../../../../src/lib/party";
import { answerStep, buildPattern, changes, drillFor } from "../../../../src/lib/practice";
import { withSeed } from "../../../../src/lib/random";
import { facingNext, jumpsNext } from "../../../../src/lib/scene";
import type { Overlay, Point, PolyShape, Scene, SlotName, StepResult, Zone } from "../../../../src/types";
import { eachOf } from "../../../codes";
import { assertLines } from "../../../lines";
import { MANY_FIGHTS_TIMEOUT } from "../../../m11s";
import { ASSAULT_CODES, ORBITAL_CODES, ULTIMATE_CODES, VOID_CODES } from "../../../m11sCodes";

const SLOTS = READY_SLOTS;

/** Narrow a step's zone to the fixed kind, failing the test when it is missing. */
function zoneOf(z: Zone | undefined): Zone {
  if (!z) throw new Error("step has no fixed zone");
  return z;
}

test("every map drill builds for each slot that plays it and every variant", () => {
  for (const m of DRILLS)
    for (const s of SLOTS.filter((x) => drillFor(m, x)))
      for (const v of m.variants ?? [null]) {
        const sc = m.build(s, v);
        assert.isAbove(sc.steps.length, 0, m.id);
        for (const st of sc.steps) {
          assert.ok(st.z || st.zf, `${m.id}: step without a zone`);
          assertLines(st.a, `${m.id} answer`);
        }
        assertLines(sc.setup, `${m.id} setup`);
        assertLines(sc.rule, `${m.id} rule`);
      }
});

test("drills with no random parts build the same pattern every time", () => {
  // JSON leaves out the zone functions, but keeps every drawn piece and every fixed zone.
  for (const m of DRILLS.filter((x) => !changes(x)))
    for (const s of SLOTS.filter((x) => drillFor(m, x))) {
      const first = JSON.stringify(m.build(s, null));
      for (let i = 0; i < 20; i++)
        assert.equal(JSON.stringify(m.build(s, null)), first, `${m.id} changed between builds, so mark it random`);
    }
  assert.equal(DRILLS.filter((x) => !changes(x)).length, 7, "7 fixed drills");
});

test("Assault Evolved: the faced weapon goes first, then clockwise", () => {
  eachOf(ASSAULT_CODES, () => {
    const A = buildAssault("H1");
    const a = A.W.map((w) => w.a);
    const d1 = (a[1] - a[0] + 360) % 360,
      d2 = (a[2] - a[0] + 360) % 360;
    assert.ok(d1 > 0 && d1 < d2, `order ${a.join(",")}`);
    assert.equal(A.states[0].f, a[0], "the boss faces the first weapon");
    assert.deepEqual(new Set(A.W.map((w) => w.type)), new Set(["axe", "sword", "scythe"]));
  });
});

test("Assault Evolved, second set: the boss does not point at the first weapon", () => {
  assert.isNull(buildAssault2("H1").states[0].f);
});

// Both sets: cactbot's "R11S Trophy Weapons" trigger reads the order from the weapons' facing.
const ASSAULT_SETS: Record<string, (s: SlotName) => JumpSet> = { "first set": buildAssault, "second set": buildAssault2 };

test.each(Object.entries(ASSAULT_SETS))("Assault Evolved, %s: the weapons stand in a triangle, gaps 90, 135 and 135", (_name, build) => {
  eachOf(ASSAULT_CODES, () => {
    const a = build("H1")
      .W.map((w) => w.a)
      .sort((x, y) => x - y);
    const gaps = [a[1] - a[0], a[2] - a[1], 360 - a[2] + a[0]].sort((x, y) => x - y);
    assert.deepEqual(gaps, [90, 135, 135], `weapons at ${a.join(", ")}`);
  });
});

test.each(Object.entries(ASSAULT_SETS))(
  "Assault Evolved, %s: each weapon faces where he jumps from, the first faces the middle",
  (_name, build) => {
    eachOf(ASSAULT_CODES, () => {
      const A = build("H1");
      let prev: Point = [50, 50];
      A.W.forEach((w, k) => {
        if (!w.axis) throw new Error("every weapon is turned");
        const l = Math.hypot(w.p[0] - prev[0], w.p[1] - prev[1]),
          t: Point = [(w.p[0] - prev[0]) / l, (w.p[1] - prev[1]) / l];
        // The long side lies square across his jump into it (the first: across the line to the middle).
        assert.closeTo(w.axis[0] * t[0] + w.axis[1] * t[1], 0, 1e-9, `weapon ${k + 1} is square to his jump`);
        // The long side runs from the butt to the tip, so the butt is on his left: u . left < 0.
        assert.isBelow(w.axis[0] * t[1] - w.axis[1] * t[0], 0, `weapon ${k + 1}: the butt is on his left`);
        prev = w.p;
      });
      const a = A.W.map((w) => w.a),
        d1 = (a[1] - a[0] + 360) % 360,
        d2 = (a[2] - a[0] + 360) % 360;
      assert.ok(d1 > 0 && d1 < d2, "clockwise after the first");
    });
  },
);

test.each(Object.entries(ASSAULT_SETS))("Assault Evolved, %s: only the first weapon lies square to the middle", (_name, build) => {
  eachOf(ASSAULT_CODES, () => {
    const A = build("H1");
    // How far each weapon's long side is from square to the line to the middle, in degrees.
    const off = A.W.map((w) => {
      if (!w.axis) throw new Error("every weapon is turned");
      const out = Math.atan2(w.p[1] - 50, w.p[0] - 50),
        along = Math.atan2(w.axis[1], w.axis[0]);
      const d = Math.abs((((along - out) * 180) / Math.PI) % 180);
      return Math.abs(90 - Math.min(d, 180 - d));
    });
    assert.closeTo(off[0], 0, 1e-6, "the first weapon is square to the middle");
    const gaps = A.W.map((w) => w.a).join(", ");
    assert.isAtLeast(off[1], 20, `weapons at ${gaps}: the second is clearly off square`);
    assert.isAtLeast(off[2], 20, `weapons at ${gaps}: the third is clearly off square`);
  });
});

/** Each jump set's builder, with a code for each of its patterns. */
const SET_BUILDERS: Record<string, [(s: SlotName) => JumpSet, readonly string[]]> = {
  buildAssault: [buildAssault, ASSAULT_CODES],
  buildAssault2: [buildAssault2, ASSAULT_CODES],
  buildUltimate: [buildUltimate, ULTIMATE_CODES],
};

test("jump sets: H1 stands at the scythe butt, H2 at the blade end", () => {
  for (const [name, [build, codes]] of Object.entries(SET_BUILDERS))
    eachOf(codes, () => {
      for (const s of SLOTS) {
        const R = build(s);
        R.W.forEach((w, k) => {
          if (w.type !== "scythe") return;
          // A type predicate: after find, TypeScript knows g is a scythe overlay with ux, uy and so on.
          const g = R.overlays.find((o): o is Extract<Overlay, { t: "scythe" }> => o.t === "scythe" && o.spawn === k);
          if (!g) throw new Error(`${name}: no scythe drawn`);
          const butt: Point = [g.x - g.ux * 10, g.y - g.uy * 10],
            blade: Point = [g.x + g.ux * 8, g.y + g.uy * 8];
          const z = zoneOf(R.steps[k].z);
          assert.equal(inZone(butt, z), s === "H1", name);
          assert.equal(inZone(blade, z), s === "H2", name);
        });
      }
    });
});

test("weapon runs: the sword pocket is behind the boss, never on him", () => {
  for (const [name, [build, codes]] of Object.entries(SET_BUILDERS))
    eachOf(codes, () => {
      for (const s of SLOTS) {
        const R = build(s);
        R.W.forEach((w, k) => {
          if (w.type !== "sword") return;
          const z = zoneOf(R.steps[k].z),
            boss = R.states[k + 1];
          if (!("fn" in z)) throw new Error(`${name}: the sword zone is a rule zone`);
          assert.ok(inZone(z.label, z), `${name}: the shown spot is inside the zone`);
          assert.notOk(inZone([boss.x, boss.y], z), `${name}: the boss's own spot`);
          // Relative to the boss, who faces the way he dashed: the pocket is behind him (never
          // relative north), H1 on his left (relative west) and H2 on his right (relative east).
          const f = boss.d;
          if (!f) throw new Error(`${name}: the boss has no dash direction at the sword`);
          const v = [z.label[0] - boss.x, z.label[1] - boss.y],
            ahead = v[0] * f[0] + v[1] * f[1],
            left = v[0] * f[1] - v[1] * f[0];
          assert.isBelow(ahead, 0, `${name}: the pocket is behind the boss`);
          // Light party 1 (H1, M1) on his left, light party 2 on his right.
          const lp1 = partyOf(s).lp === 1;
          assert.equal(left > 0, lp1, `${name}: ${s} on the boss's ${lp1 ? "left" : "right"}`);
        });
      }
    });
});

test("weapon runs: the sword's best spot is 2 yalms clear of both arms of the cross", () => {
  for (const [name, [build, codes]] of Object.entries(SET_BUILDERS))
    eachOf(codes, () => {
      for (const s of SLOTS) {
        const R = build(s);
        R.W.forEach((w, k) => {
          if (w.type !== "sword") return;
          const st = R.steps[k],
            boss = R.states[k + 1];
          if (!st.stand) throw new Error(`${name}: a sword step has no best spot`);
          assert.ok(inZone(st.stand, zoneOf(st.z)), `${name}: the best spot is in the pocket`);
          // Each arm reaches 12.5 units (5 yalms) from its center line, and the spot is 5 units (2 yalms)
          // past both: 17.5 units along each, so about 24.7 units from him on the diagonal.
          const d = Math.hypot(st.stand[0] - boss.x, st.stand[1] - boss.y);
          assert.ok(d > 24.5 && d < 25, `${name}: ${d.toFixed(1)} units from him, not 2 yalms clear of the arms`);
          // The whole pocket is safe, also far from him: one more step out along the diagonal, or to
          // the arena edge, is still correct (the arms reach past the arena), but for a tornado
          // already on the floor.
          const diag: Point = [(st.stand[0] - boss.x) / d, (st.stand[1] - boss.y) / d];
          const floor = R.steps.slice(0, k).flatMap((x): Point[] => (x.leave?.t === "tornado" ? [[x.leave.x, x.leave.y]] : []));
          for (const k of [20, 40]) {
            const far: Point = [st.stand[0] + diag[0] * k, st.stand[1] + diag[1] * k];
            const inTornado = floor.some((t) => Math.hypot(far[0] - t[0], far[1] - t[1]) < TORNADO_R);
            if (far[0] >= 0 && far[0] <= 100 && far[1] >= 0 && far[1] <= 100 && !inTornado)
              assert.ok(inZone(far, zoneOf(st.z)), `${name}: ${k} units farther out is still in the pocket`);
          }
          // Not on the corner: a circle of 4.5 units around the spot is all inside the pocket, so it is
          // clear of both arms of the cross.
          for (let a = 0; a < 360; a += 22.5) {
            const r = (a * Math.PI) / 180,
              p: Point = [st.stand[0] + 4.5 * Math.cos(r), st.stand[1] + 4.5 * Math.sin(r)];
            assert.ok(inZone(p, zoneOf(st.z)), `${name}: the spot is too close to an arm of the cross`);
          }
        });
      }
    });
});

test("Ultimate Trophy Weapons: the first spawn sets the direction, and the last is north", () => {
  eachOf(ULTIMATE_CODES, () => {
    const U = buildUltimate("H1"),
      a = U.W.map((w) => w.a),
      t = U.W.map((w) => w.type);
    assert.equal(a[5], 0, "the last weapon is north");
    assert.ok(U.cw ? a[0] > 180 && a[1] === 315 : a[0] < 180 && a[1] === 45, "first south of west or east, then NW or NE");
    assert.deepEqual(
      a.slice(2).sort((x, y) => x - y),
      [0, 90, 180, 270],
      "the last four sit on the cardinals",
    );
    for (let k = 1; k < 6; k++) {
      const turn = ((a[k] - a[k - 1]) * (U.cw ? 1 : -1) + 360) % 360;
      assert.ok(turn > 0 && turn < 180, "every spawn keeps turning the same way");
    }
    assert.equal(new Set(t.slice(0, 3)).size, 3, "the first three are all different");
    assert.equal(new Set(t.slice(3)).size, 3, "the last three are all different");
    assert.deepEqual(
      U.steps.map((st) => Boolean(st.leave)),
      [false, false, true, true, true, true],
      "the last four leave tornadoes",
    );
    assert.deepEqual(
      U.steps.flatMap((st) => (st.leave?.t === "tornado" ? [[st.leave.x, st.leave.y]] : [])),
      U.W.slice(2).map((w) => TORNADO_BAITS.find((b) => Math.hypot(b.tornado[0] - w.p[0], b.tornado[1] - w.p[1]) < 10)?.tornado ?? []),
      "each tornado shows where the Tornadoes drill has it",
    );
    assert.isNull(U.states[0].f, "the boss does not point at the first weapon");
  });
});

test("Ultimate Trophy Weapons: no correct spot is in a tornado already on the floor", { timeout: MANY_FIGHTS_TIMEOUT }, () => {
  // Every weapon order: two shuffles of three, and both directions.
  for (const s of SLOTS)
    eachOf(ULTIMATE_CODES, () => {
      const U = buildUltimate(s);
      const floor: Point[] = [];
      U.steps.forEach((st, k) => {
        const z = zoneOf(st.z);
        for (const t of floor)
          for (let r = 0; r < TORNADO_R; r += 1)
            for (let a = 0; a < 360; a += 15) {
              const p: Point = [t[0] + r * Math.sin((a * Math.PI) / 180), t[1] - r * Math.cos((a * Math.PI) / 180)];
              assert.notOk(inZone(p, z), `${s}, ${U.cw ? "cw" : "ccw"}, step ${k + 1} (${U.W[k].type}): (${p}) is in a tornado`);
            }
        if (st.leave?.t === "tornado") floor.push([st.leave.x, st.leave.y]);
      });
    });
});

test("Ultimate Trophy Weapons: a sword pocket with a tornado in it draws the tornado as a hole", () => {
  // Clockwise, H2: the fifth weapon (west) has the third one's tornado (east) in its pocket.
  let swords = 0;
  eachOf(ULTIMATE_CODES, () => {
    const U = buildUltimate("H2", true);
    if (U.W[4].type !== "sword") return;
    swords++;
    const shown = zoneOf(U.steps[4].z);
    const show = "show" in shown ? (shown.show[0] as PolyShape) : undefined;
    const hole = show?.hole;
    if (!hole) throw new Error("the pocket has no hole");
    const c = hole.reduce((m, p) => [m[0] + p[0] / hole.length, m[1] + p[1] / hole.length], [0, 0]);
    const t = U.steps[2].leave;
    assert.equal(t?.t, "tornado");
    if (t?.t !== "tornado") return;
    assert.approximately(c[0], t.x, 0.01);
    assert.approximately(c[1], t.y, 0.01);
  });
  assert.isAbove(swords, 0, "no clockwise set had a sword fifth");
});

test("Void Stardust: the next puddle goes just outside the last one, clockwise", () => {
  const z = nextPuddle([{ p: [50, 33], correct: true, z: { c: [50, 33], r: 9 }, drop: [50, 33] }]);
  if (!("fn" in z)) throw new Error("the puddle zone is a rule zone");
  // A puddle is 6 yalms (15 units) across its radius, so "just outside" is a step of 15 to 21 units.
  assert.ok(inZone([64, 40], z), "small step clockwise");
  assert.ok(inZone(z.label, z), "the shown spot");
  assert.notOk(inZone([67, 50], z), "far step");
  assert.notOk(inZone([36, 40], z), "counterclockwise");
  assert.notOk(inZone([59.5, 36.5], z), "still inside the last puddle");
  assert.notOk(inZone([52, 35], z), "inside the last puddle");
});

/* Results for the Void Stardust drill when every answer is correct: the weapon pick (no
   puddle), then the three puddles at their usual spots, each placed by nextPuddle. */
const asDrops = (ps: Point[]): StepResult[] => ps.map((d) => ({ p: d, correct: true, z: { c: d, r: 5 }, drop: d }));
const PUDDLES: Point[] = [1, 2].reduce((ps: Point[]) => [...ps, zoneCenter(nextPuddle(asDrops(ps)))], [[50, 33]]);
const VOID_RESULTS: StepResult[] = [{ p: [0, 0], correct: true, z: { c: [0, 0], r: 1 }, drop: null }, ...asDrops(PUDDLES)];
/** True if p is within d of an edge of the polygon. */
const nearEdge = (p: Point, poly: Point[], d: number): boolean =>
  poly.some((a, i) => {
    const b = poly[(i + 1) % poly.length],
      ab: Point = [b[0] - a[0], b[1] - a[1]],
      len2 = ab[0] * ab[0] + ab[1] * ab[1];
    const t = len2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1]) / len2)) : 0;
    return dist(p, [a[0] + ab[0] * t, a[1] + ab[1] * t]) < d;
  });

test("Void Stardust spread: any open spot, drawn as four slices around the boss", () => {
  const z = cometSpread("H1")(VOID_RESULTS);
  if (!("fn" in z)) throw new Error("the spread zone is a rule zone");
  assert.ok(inZone(z.label, z), "the shown spot");
  assert.isBelow(z.label[0], 50, "H1's shown spot is west");
  assert.equal(z.show.length, 4, "one slice for each side of the boss");
  for (const p of [
    [30, 50],
    [10, 50],
    [50, 90],
    [5, 5],
    [90, 30],
  ] as Point[])
    assert.ok(inZone(p, z), `open ground: ${p}`);
  assert.notOk(inZone([65, 35], z), "the OT spot");
  // A spread is 6 yalms (15 units): closer than that to a melee spot hits them.
  assert.notOk(inZone([37, 63], z), "next to the M1 spot");
  assert.notOk(inZone([30, 75], z), "4.5 yalms from M1");
  // Every puddle goes off before the spread, so none of them closes a spot.
  assert.ok(inZone([50, 17], z), "on the first puddle");
  assert.notOk(inZone([50, 58], z), "inside the hitbox");
  drawnMatchesRule(z);
  assert.isAbove(zoneCenter(cometSpread("H2")(VOID_RESULTS))[0], 50, "H2's shown spot is east");
});

test("Raw Steel Trophy axe: the spread area stays a spread away from the other spread spots", () => {
  const drill = DRILLS.find((m) => m.id === "m-raw-axe");
  if (!drill) throw new Error("missing drill m-raw-axe");
  // The tanks do not spread: they stack in front for the tank buster.
  for (const s of SLOTS.filter((x) => partyOf(x).role !== "Tank")) {
    const z = zoneOf(stepZone(drill.build(s, null).steps[0], []));
    if (!("fn" in z)) throw new Error("the axe spread zone is a rule zone");
    assert.ok(inZone(z.label, z), `${s}: the shown spot`);
    drawnMatchesRule(z);
  }
  const h1 = zoneOf(stepZone(drill.build("H1", null).steps[0], []));
  // M1's spot is (37.5, 62.5). A spread is 6 yalms (15 units).
  assert.notOk(inZone([30.25, 75.25], h1), "H1: 5.8 yalms from M1");
  assert.ok(inZone([30, 88], h1), "H1: farther out, clear of M1");
  const h2 = zoneOf(stepZone(drill.build("H2", null).steps[0], []));
  assert.notOk(inZone([69.75, 75.25], h2), "H2: 5.8 yalms from M2");
});

test("Raw Steel Trophy axe: it draws the tank stack and six spreads, at BossMod's size", () => {
  const drill = DRILLS.find((m) => m.id === "m-raw-axe");
  if (!drill) throw new Error("missing drill m-raw-axe");
  const st = drill.build("H1", null).steps[0];
  const circles = (st.reveal ?? []).filter((o) => o.t === "aoe");
  assert.equal(circles.length, 7, "one Shared Tank Buster and six spreads");
  assert.equal(st.hits?.length, 6, "every hit but your own spread must miss you");
  const r = ATTACK.yalms(bossmod("RawSteelAxeImpact").range);
  for (const c of circles) if (c.t === "aoe") assert.closeTo(c.r, r, 1e-9);
  assert.sameMembers(Object.keys(st.party ?? {}), ["MT", "OT", "H2", "M1", "M2", "R1", "R2"], "every other player has a spot");
});

test("Void Stardust into the second weapons: every correct spot is inside its zone", () => {
  const drill = DRILLS.find((m) => m.id === "m-void");
  if (!drill) throw new Error("missing drill m-void");
  eachOf(VOID_CODES, () => {
    for (const s of SLOTS)
      for (const v of ["stack", "spread"]) {
        const sc = drill.build(s, v);
        assert.equal(sc.steps.length, 8, "pick, three puddles, stack or spread, then all three weapons");
        assert.deepEqual(
          sc.steps.slice(6).map((st) => st.q),
          ["Second weapon: click where you go.", "Third weapon: click where you go."],
        );
        const pick = sc.steps[0].z,
          z = stepZone(sc.steps[4], VOID_RESULTS);
        if (!pick || !z) throw new Error("missing zone");
        if (!("fn" in z)) throw new Error("the stack or spread zone is a rule zone");
        assert.ok(inZone(z.label, z), `${v}: the shown spot is correct`);
        // The pick answer starts "The axe, ..." when the axe goes first.
        if (v === "stack" && "c" in pick && !sc.steps[0].a[0].startsWith("The axe")) {
          // In max melee range (8.5 yalms), one more step clockwise, out of the last puddle.
          assert.isAtMost(dist(z.label, [50, 50]), 21.25, "the stack is in max melee range");
          assert.isAtLeast(dist(z.label, PUDDLES[2]), 15, "the stack is out of the last puddle");
        }
      }
  });
});

test("Orbital Omen: Hector's dodge is safe for every pattern", () => {
  const spot = (c: number, r: number): Point => [c === 1 ? 38 : 62, r === 1 ? 44 : 56];
  eachOf(ORBITAL_CODES, () => {
    const O = buildOrbital(),
      V: number[] = [],
      H: number[] = [];
    for (const o of O.overlays) if (o.t === "portal" && o.n != null) (o.vert ? V : H)[o.n - 1] = Math.floor((o.vert ? o.x : o.y) / 25);
    assert.ok([1, 2].includes(V[1]) && [1, 2].includes(H[1]), "the #2 lines cross in a middle square");
    assert.sameMembers(V, [0, 1, 2, 3], "each column fires once");
    assert.sameMembers(H, [0, 1, 2, 3], "each row fires once");
    const path = [spot(V[1], H[1]), spot(3 - V[1], 3 - H[1]), spot(V[1], H[1]), spot(V[1], H[1])];
    O.steps.forEach((st, k) => {
      assert.ok(inZone(path[k], zoneOf(st.z)), `step ${k + 1}`);
    });
    assert.notOk(inZone(path[0], zoneOf(O.steps[1].z)), "staying put gets hit by the #2 lines");
  });
});

test("Orbital Omen: the sets other than #2 come in any order, as in Hector's video (east #1 an outer row)", () => {
  const firstRows = new Set<number>();
  eachOf(ORBITAL_CODES, () => {
    for (const o of buildOrbital().overlays) if (o.t === "portal" && !o.vert && o.n === 1) firstRows.add(Math.floor(o.y / 25));
  });
  assert.sameMembers([...firstRows], [0, 1, 2, 3]);
});

test("Meteorain: both healers go under the boss for the markers first", () => {
  const drill = DRILLS.find((m) => m.id === "m-meteor-2");
  if (!drill) throw new Error("missing drill m-meteor-2");
  for (const s of ["H1", "H2"] as const) {
    const z = zoneOf(drill.build(s, null).steps[0].z);
    assert.ok(inZone([50, 50], z), `${s}: under the boss`);
    assert.notOk(inZone(METEOR_ROCKS.nw, z), `${s}: max melee is too far out`);
  }
});

test("Meteorain: your meteor marker comes once you are under the boss, and the other healer has one too", () => {
  const drill = DRILLS.find((m) => m.id === "m-meteor-2");
  if (!drill) throw new Error("missing drill m-meteor-2");
  for (const s of ["H1", "H2"] as const) {
    const sc = drill.build(s, null);
    assert.deepInclude(sc.headMark, { you: true, at: 1, follow: true, marker: "meteor" });
    assert.equal(sc.headMark?.on.label, s);
    assert.deepEqual(sc.headMark?.also, [s === "H1" ? "H2" : "H1"], `${s}: the other healer has one too`);
  }
});

test("Meteorain: the second Line Stack shows only once you dropped your meteor", () => {
  const drill = DRILLS.find((m) => m.id === "m-meteor-2");
  if (!drill) throw new Error("missing drill m-meteor-2");
  const isLineStack = (o: Overlay): boolean => o.t === "band" && Boolean(o.stack);
  for (const s of ["H1", "H2"] as const) {
    const drop = drill.build(s, null).steps[1];
    // Drawn while the question shows, it would give away where the Line Stacks go.
    assert.notOk(drop.cue?.some(isLineStack), `${s}: not while you choose your drop`);
    assert.ok(drop.reveal?.some(isLineStack), `${s}: after the drop`);
  }
});

test("Meteorain: the melee and the ranged carry their meteor markers until their meteors land", () => {
  for (const [id, who] of [
    ["m-meteor-1", ["M1", "M2"]],
    ["m-meteor-3", ["R1", "R2"]],
  ] as const) {
    const drill = DRILLS.find((m) => m.id === id);
    if (!drill) throw new Error(`missing drill ${id}`);
    const head = drill.build("H1", null).headMark;
    assert.deepInclude(head, { you: false, marker: "meteor" }, `${id}: until the first step is answered`);
    assert.isUndefined(head?.at, `${id}: from the start`);
    assert.sameMembers([head?.on.label, ...(head?.also ?? [])], [...who], `${id}: on ${who.join(" and ")}`);
  }
});

test("Meteorain: H1 drops NW in max melee, H2 farther out on the SW line", () => {
  const drill = DRILLS.find((m) => m.id === "m-meteor-2");
  if (!drill) throw new Error("missing drill m-meteor-2");
  const h1 = zoneOf(drill.build("H1", null).steps[1].z),
    h2 = zoneOf(drill.build("H2", null).steps[1].z);
  assert.ok(inZone(METEOR_ROCKS.nw, h1));
  assert.notOk(inZone([44, 44], h1), "under the boss");
  assert.notOk(inZone([30, 30], h1), "past max melee");
  assert.ok(inZone([26, 74], h2));
  assert.notOk(inZone(METEOR_ROCKS.sw, h2), "on top of the first SW rock");
});

test("Meteorain: no healer's drop spot is too close to a rock already down", () => {
  const drill = DRILLS.find((m) => m.id === "m-meteor-2");
  if (!drill) throw new Error("missing drill m-meteor-2");
  for (const s of ["H1", "H2"] as const) {
    const z = zoneOf(drill.build(s, null).steps[1].z);
    // Every accepted spot on a fine grid over the arena.
    for (let x = 0; x <= 100; x += 0.5)
      for (let y = 0; y <= 100; y += 0.5) {
        if (!inZone([x, y], z)) continue;
        for (const rock of [METEOR_ROCKS.ne, METEOR_ROCKS.sw])
          assert.ok(Math.hypot(x - rock[0], y - rock[1]) >= ROCK_GAP, `${s}: ${x},${y} is too close to ${rock}`);
      }
  }
});

test("Meteorain: the first Line Stack spot is outside the boss's hitbox, inside the line", () => {
  const drill = DRILLS.find((m) => m.id === "m-meteor-1");
  if (!drill) throw new Error("missing drill m-meteor-1");
  const z = zoneOf(drill.build("H1", null).steps[0].z);
  if (!("c" in z)) throw new Error("expected a circle");
  assert.ok(Math.hypot(z.c[0] - 50, z.c[1] - 50) - z.r > HITBOX, "past the tanks at his hitbox");
  assert.ok(z.r <= LINE_STACK_HALF, "inside the line");
});

test("Meteorain: the rocks near the boss are in max melee, and each stack spot is behind its rock", () => {
  for (const p of [METEOR_ROCKS.ne, METEOR_ROCKS.sw, METEOR_ROCKS.nw, METEOR_ROCKS.ne2]) {
    const r = Math.hypot(p[0] - 50, p[1] - 50);
    assert.ok(r > HITBOX && r <= MELEE_R, `${p} is in max melee`);
  }
  // The third and fourth Line Stacks: the whole stack spot is farther out than the rock it breaks.
  for (const [id, rock] of [
    ["m-meteor-3", METEOR_ROCKS.nw],
    ["m-meteor-4", METEOR_ROCKS.ne2],
  ] as const) {
    const drill = DRILLS.find((m) => m.id === id);
    if (!drill) throw new Error(`missing drill ${id}`);
    const z = zoneOf(drill.build("H1", null).steps[0].z);
    if (!("c" in z)) throw new Error("expected a circle");
    assert.ok(Math.hypot(z.c[0] - 50, z.c[1] - 50) - z.r > Math.hypot(rock[0] - 50, rock[1] - 50), `${id}: behind the rock`);
  }
});

test("Void Stardust into the weapons: the puddles are gone when the weapons start", () => {
  const drill = DRILLS.find((m) => m.id === "m-void");
  if (!drill) throw new Error("missing drill m-void");
  for (const s of SLOTS)
    for (const v of ["stack", "spread"]) {
      const steps = drill.build(s, v).steps,
        first = steps.findIndex((st) => st.clearDrops);
      // Only the first of the three weapons clears them. All puddles drop before it, none after.
      assert.equal(steps.filter((st) => st.clearDrops).length, 1);
      assert.equal(first, steps.length - 3, "the first weapon clears the puddles");
      assert.ok(
        steps.slice(0, first).some((st) => st.drop),
        "the puddles drop before the weapons",
      );
      assert.notOk(
        steps.slice(first).some((st) => st.drop),
        "no puddle drops during the weapons",
      );
    }
});

test("weapon runs: before each jump, the boss turns to face the weapon he jumps to next", () => {
  const sets: Array<[string, readonly string[], () => [JumpSet, Scene]]> = [
    [
      "first set",
      ASSAULT_CODES,
      () => {
        const A = buildAssault("H1");
        return [A, assaultScene(A, "H1")];
      },
    ],
    [
      "Ultimate",
      ULTIMATE_CODES,
      () => {
        const U = buildUltimate("H1");
        return [U, ultimateScene(U)];
      },
    ],
  ];
  for (const [name, codes, build] of sets)
    eachOf(codes, () => {
      const [R, sc] = build();
      // n weapons have hit: he stands on weapon n and turns to face weapon n + 1.
      for (let n = 1; n < R.states.length - 1; n++) {
        const now = R.states[n],
          next = R.states[n + 1],
          b = facingNext(sc, n, now);
        assert.deepEqual([b.x, b.y], [now.x, now.y], `${name}: he turns where he stands`);
        assert.closeTo(b.f ?? -1, angOf([next.x - now.x, next.y - now.y]), 1e-9, `${name} after weapon ${n}`);
      }
      for (let n = 0; n < R.states.length - 1; n++) assert.isTrue(jumpsNext(sc, n), `${name}: a jump after step ${n}`);
      const last = R.states[R.states.length - 1];
      assert.isFalse(jumpsNext(sc, R.states.length - 1), `${name}: no jump after the last weapon`);
      assert.equal(facingNext(sc, R.states.length - 1, last), last, `${name}: no jump after the last weapon`);
    });
});

/** Away from the edge of the drawn area, a point is inside it exactly when the drill accepts it. */
function drawnMatchesRule(z: Zone): void {
  if (!("fn" in z)) throw new Error("a rule zone");
  const polys = z.show.flatMap((sh) => ("poly" in sh ? [sh] : []));
  assert.isAbove(polys.length, 0, "the area is drawn");
  // A ring's hole is not part of its area.
  const near = (pt: Point, sh: PolyShape): boolean => nearEdge(pt, sh.poly, 0.8) || Boolean(sh.hole && nearEdge(pt, sh.hole, 0.8));
  const inside = (pt: Point, sh: PolyShape): boolean => inPoly(pt, sh.poly) && !(sh.hole && inPoly(pt, sh.hole));
  for (let x = 0; x <= 100; x++)
    for (let y = 0; y <= 100; y++) {
      const pt: Point = [x, y];
      if (polys.some((sh) => near(pt, sh))) continue;
      assert.equal(
        polys.some((sh) => inside(pt, sh)),
        inZone(pt, z),
        `drawn area and rule disagree at ${pt}`,
      );
    }
}

test("Void Stardust stack: one more step clockwise, just past the third puddle, in max melee", () => {
  const z = nextPuddle(VOID_RESULTS);
  if (!("fn" in z)) throw new Error("the stack zone is a rule zone");
  assert.ok(inZone(z.label, z), "the shown spot");
  assert.isAtMost(dist(z.label, [50, 50]), 21.25, "the shown spot is in max melee range");
  assert.isAtLeast(dist(z.label, PUDDLES[2]), 15, "the shown spot is out of the third puddle");
  assert.isAbove(
    angOf([z.label[0] - 50, z.label[1] - 50]),
    angOf([PUDDLES[2][0] - 50, PUDDLES[2][1] - 50]),
    "clockwise from the third puddle",
  );
  assert.notOk(inZone(PUDDLES[2], z), "inside the third puddle");
  assert.notOk(inZone([50, 75], z), "south, past max melee range");
  assert.ok(inZone([48, 66], z), "the stack in the Learn pictures");
});

test("Void Stardust: every puddle and the stack are in max melee", () => {
  const drill = DRILLS.find((m) => m.id === "m-void");
  if (!drill) throw new Error("missing drill m-void");
  for (const s of SLOTS)
    for (const v of ["stack", "spread"]) {
      const sc = drill.build(s, v);
      const results: StepResult[] = [VOID_RESULTS[0]];
      for (const st of sc.steps.slice(1, v === "stack" ? 5 : 4)) {
        const z = st.z ?? st.zf?.(results);
        if (!z) throw new Error("missing zone");
        const p = zoneCenter(z);
        assert.ok(inZone(p, z), `${st.q}: the shown spot`);
        assert.isAtMost(dist(p, [50, 50]), 21.25, `${st.q}: in max melee range`);
        for (const far of [
          [50, 5],
          [95, 50],
          [50, 95],
          [5, 50],
        ] as Point[])
          assert.notOk(inZone(far, z), `${st.q}: not at the edge`);
        results.push({ p, correct: true, z, drop: p });
      }
    }
  drawnMatchesRule(zoneOf(drill.build("H1", "stack").steps[1].z));
});

test("Second Void Stardust: the puddles and the stack go around the boss on the third weapon, in max melee", () => {
  // The boss on a weapon near the north wall, facing south, so his butt is north of him.
  const boss = { x: 50, y: 21, f: 180 };
  const sc = voidAgain("H1", false, boss);
  const results: StepResult[] = [];
  for (const st of sc.steps) {
    const z = st.z ?? st.zf?.(results);
    if (!z) throw new Error("missing zone");
    const p = zoneCenter(z);
    assert.ok(inZone(p, z), `${st.q}: the shown spot`);
    assert.isAtMost(dist(p, [boss.x, boss.y]), 21.25, `${st.q}: in max melee range`);
    results.push({ p, correct: true, z, drop: st.drop ? p : null });
  }
  drawnMatchesRule(zoneOf(sc.steps[0].z));
});

test("Dance of Domination: every pair spot is clear of the 10-yalm Hurricane Explosion lines", () => {
  // Distance from p to the line through a and b.
  const off = (p: Point, a: Point, b: Point): number =>
    Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / Math.hypot(b[0] - a[0], b[1] - a[1]);
  for (const [who, c] of Object.entries(DANCE_PAIRS))
    for (const l of DANCE_LINES) {
      const d = off(c, [l.x, l.y], [l.x2, l.y2]);
      // Out of half the line's width (12.5). H1 and H2 also have room for the drill's 5-unit answer circle.
      assert.isAbove(d, 12.5 + (who[0] === "H" ? 5 : 0), `${who} is too close to the line from ${l.x},${l.y}`);
    }
  // The H1 and H2 answers are those spots, and a ranged pairs on its healer's. A melee pairs on its
  // tank's spot, with a smaller circle: that spot is close to two lines.
  const drill = DRILLS.find((m) => m.id === "m-dance");
  if (!drill) throw new Error("missing drill m-dance");
  const SUPPORT_OF: Partial<Record<SlotName, SlotName>> = { M1: "MT", M2: "OT", R1: "H1", R2: "H2" };
  for (const s of SLOTS) {
    const z = zoneOf(drill.build(s, null).steps[0].z);
    if (!("c" in z)) throw new Error("a pair spot is a circle");
    assert.deepEqual(z.c, DANCE_PAIRS[SUPPORT_OF[s] ?? s], s);
    if (partyOf(s).role === "Healer" || partyOf(s).role === "Ranged") assert.equal(z.r, 5, s);
    else assert.isAtLeast(z.r, 2.5, s);
  }
  // The pair shares the 6-yalm Eye of the Hurricane stack where it stands.
  const at: Point = [30, 90];
  for (const s of SLOTS)
    assert.deepEqual(drill.build(s, null).steps[0].revealAt?.(at), [ATTACK.circle(at, bossmod("EyeOfTheHurricane").range)]);
});

/** True when p is on the west (or east) platform, or at its north (or south) end. */
const onSide = (p: Point, side: SplitSide): boolean => p[0] >= PLATFORM_X[side][0] && p[0] <= PLATFORM_X[side][1];
const atEnd = (p: Point, end: SplitEnd): boolean => (end === "north" ? p[1] < 50 : p[1] > 50);
/** True when p is in the inner (or outer) half of its platform's width. */
const inHalf = (p: Point, side: SplitSide, half: SplitHalf): boolean => {
  const mid = (PLATFORM_X[side][0] + PLATFORM_X[side][1]) / 2,
    inner = side === "west" ? p[0] >= mid : p[0] <= mid;
  return half === "inner" ? inner : !inner;
};
const SIDES: SplitSide[] = ["west", "east"],
  ENDS: SplitEnd[] = ["north", "south"],
  HALVES: SplitHalf[] = ["inner", "outer"];

test("Arena Split: the platforms and the portal lines are BossMod's", () => {
  const yalms = (u: number): number => u / 2.5;
  // Each platform is 20 yalms wide, with a 12-yalm gap between them (BossMod's Flatliner file).
  for (const side of SIDES) assert.equal(yalms(PLATFORM_X[side][1] - PLATFORM_X[side][0]), 20, side);
  assert.equal(yalms(PLATFORM_X.east[0] - PLATFORM_X.west[1]), 12, "the gap");
  // Each portal line covers exactly one half of a platform's width, from end to end.
  for (const [x0, x1] of PORTAL_LINE_X) {
    const side: SplitSide = x0 < 50 ? "west" : "east",
      half = HALVES.find((h) => inHalf([x0 + 0.1, 50], side, h) && inHalf([x1 - 0.1, 50], side, h));
    assert.ok(half, `the line from ${x0} to ${x1} covers one half of the ${side} platform`);
  }
});

test("Arena Split: a round puts you in close, then at your end, out of the portal lines", { timeout: MANY_FIGHTS_TIMEOUT }, () => {
  for (const s of SLOTS)
    for (const side of SIDES)
      for (const end of ENDS)
        for (const covered of HALVES)
          for (const tether of [true, false])
            for (const endsSide of SIDES) {
              const sc = splitRound(s, { tether, side, end, covered, endsSide, plan: lineupPlan(s, tether, { side, end }) }),
                what = `${s} ${side} ${end} ${covered} ${tether ? "tether" : "marker"} ${endsSide}`;
              // Answer each step at its shown spot, as the moving marker does.
              const results: StepResult[] = [];
              for (const st of sc.steps) {
                const z = zoneOf(st.zf ? st.zf(results) : st.z),
                  p = zoneCenter(z);
                assert.ok(inZone(p, z), `${what}: ${st.q}`);
                results.push({ p, correct: true, z, drop: st.drop ? p : null });
              }
              // With a tether, you first wait a step back until the Fire Breath markers are out:
              // further from the boss than anywhere in the bait spot, as they go on the four closest.
              const k = tether ? 1 : 0;
              if (tether) {
                const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
                // The nearest spot of a box to the boss, and its furthest (a corner).
                const [b0, c0, b1, c1] = SPLIT_BACK[side].rect,
                  [i0, j0, i1, j1] = SPLIT_INNER[side].rect;
                const nearest = Math.hypot(clamp(50, b0, b1) - 50, clamp(50, c0, c1) - 50),
                  furthest = Math.max(...[i0, i1].flatMap((x) => [j0, j1].map((y) => Math.hypot(x - 50, y - 50))));
                assert.isAbove(nearest - furthest, 2, `${what}: wait further from the boss than any bait spot`);
                assert.ok(onSide(results[0].p, side), `${what}: wait on your platform`);
              }
              const [p1, p2, p3, lineup] = results.slice(k).map((r) => r.p);
              assert.ok(onSide(p1, side) && Math.abs(p1[1] - 50) < 1, "in close, at the middle of the inner edge");
              assert.ok(inHalf(p1, side, "inner"), "the first puddle is in the inner half");
              // Each puddle goes just outside the last, toward your end, tight against the inner edge.
              for (const [a, b] of [
                [p1, p2],
                [p2, p3],
              ]) {
                assert.ok(Math.hypot(b[0] - a[0], b[1] - a[1]) >= 15, "just outside the last puddle");
                assert.ok(end === "north" ? b[1] < a[1] : b[1] > a[1], `toward the ${end} end`);
                const gap = side === "west" ? PLATFORM_X.west[1] - b[0] : b[0] - PLATFORM_X.east[0];
                assert.ok(gap >= 0 && gap <= 6.5, "tight against the inner edge");
              }
              assert.deepEqual(
                results.map((r) => r.drop !== null),
                [...(tether ? [false] : []), true, true, true, false],
                "three puddles",
              );
              assert.ok(onSide(lineup, side) && atEnd(lineup, end), `${what}: the ${end} end`);
              assert.ok(inHalf(lineup, side, covered === "inner" ? "outer" : "inner"), `${what}: out of the portal lines`);
              assert.ok(Math.hypot(lineup[0] - p3[0], lineup[1] - p3[1]) >= 15, "out of the third puddle");
              // The portal lines' portals show with the lineup question, outside the north and south
              // walls, over the half they hit; the half itself shows only after the answer.
              const linePortals = (sc.steps[k + 3].cue ?? []).filter((o) => o.t === "portal");
              assert.equal(linePortals.length, 2, "one portal for each portal line");
              assert.equal(new Set(linePortals.map((o) => o.y)).size, 1, "both at the same end");
              for (const o of linePortals) {
                assert.ok(o.y < 0 || o.y > 100, "outside the north or south wall");
                const sd: SplitSide = o.x < 50 ? "west" : "east";
                assert.ok(inHalf([o.x, 50], sd, sd === side ? covered : covered === "inner" ? "outer" : "inner"), "over the half it hits");
              }
              assert.notOk(
                sc.steps[k + 3].cue?.some((o) => o.t === "lane"),
                "the half hit is not given away",
              );
              assert.ok(
                sc.steps[k + 3].reveal?.some((o) => o.t === "lane"),
                "the half hit shows after the answer",
              );
              // A tether stretches at the wall; a marker goes to the wall-side corner of the number waymark.
              if (tether) assert.ok(end === "north" ? lineup[1] <= 5 : lineup[1] >= 95, `${what}: at the wall`);
              else {
                const wm: Point = [side === "west" ? 9 : 91, end === "north" ? 19 : 81];
                assert.ok(Math.abs(lineup[0] - wm[0]) <= 6.5 && Math.abs(lineup[1] - wm[1]) <= 6.5, `${what}: at the waymark`);
                assert.ok(end === "north" ? lineup[1] < wm[1] : lineup[1] > wm[1], `${what}: its wall-side corner`);
              }
              // The third puddle as far toward your end and as far out as it may go: a clear spot is still left.
              for (const x of side === "west"
                ? [PLATFORM_X.west[1] - 6.5, PLATFORM_X.west[1]]
                : [PLATFORM_X.east[0], PLATFORM_X.east[0] + 6.5]) {
                const third = zoneOf(sc.steps[k + 2].zf?.(results.slice(0, k + 2))),
                  dir = end === "north" ? -1 : 1,
                  far = Array.from({ length: 13 }, (_x, i): Point => [x, p2[1] + dir * (21 - i * 0.5)]).find((q) => inZone(q, third));
                if (!far) continue;
                const worst = [...results.slice(0, k + 2), { ...results[k + 2], p: far, drop: far }],
                  z4 = zoneOf(sc.steps[k + 3].zf?.(worst));
                assert.ok(inZone(zoneCenter(z4), z4), `${what}: a clear spot is left`);
              }
              for (const st of sc.steps) assertLines(st.a, sc.setup.join(" "));
              // Your tether: red in close, blue at the lineup spot. Where you start, in the middle
              // of the platform, a portal near the far end can already stretch it.
              if (tether) {
                const t = sc.tethers?.you;
                if (!t) throw new Error(`${what}: no tether`);
                assert.isFalse(isStretched(t.portal, p1), `${what}: not stretched in close`);
                assert.ok(isStretched(t.portal, lineup), `${what}: stretched at the lineup`);
                // The portal is on the other platform's side, in the half away from your end.
                assert.ok(
                  side === "west" ? t.portal[0] > PLATFORM_X.east[1] : t.portal[0] < PLATFORM_X.west[0],
                  `${what}: the portal's side`,
                );
                assert.ok(atEnd(t.portal, end === "north" ? "south" : "north"), `${what}: the portal's half`);
              } else assert.isUndefined(sc.tethers?.you, what);
              // At the lineup, every other tether is stretched: two on each platform, one at each end.
              const plan = lineupPlan(s, tether, { side, end }),
                lineupParty = sc.steps[k + 3].party ?? {},
                cords = Object.entries(sc.tethers?.party ?? {}).map(([l, portal]) => {
                  const p = lineupParty[l as SlotName];
                  if (!Array.isArray(p)) throw new Error(`${what}: ${l} has no lineup spot`);
                  return { portal, p };
                });
              assert.equal(cords.length, tether ? 3 : 4, `${what}: the other tethers`);
              assert.sameMembers(
                Object.keys(sc.tethers?.party ?? {}),
                Object.keys(plan).filter((l) => l !== s && plan[l as SlotName].tether),
                `${what}: each is a tethered player's`,
              );
              const ends = [...cords.map((c) => c.p), ...(tether ? [lineup] : [])];
              for (const sd of SIDES)
                for (const e of ENDS)
                  assert.equal(ends.filter((p) => onSide(p, sd) && atEnd(p, e)).length, 1, `${what}: one tether at the ${e} end of ${sd}`);
              for (const c of cords) assert.ok(isStretched(c.portal, c.p), `${what}: another tether is stretched`);
            }
});

/** Where the tower at c knocks a player standing at p: TOWER_KNOCKBACK straight away from c. */
const landing = (c: Point, p: Point): Point => {
  const d = Math.hypot(p[0] - c[0], p[1] - c[1]);
  return [p[0] + ((p[0] - c[0]) / d) * TOWER_KNOCKBACK, p[1] + ((p[1] - c[1]) / d) * TOWER_KNOCKBACK];
};
/** True when p is on a platform's floor. */
const onFloor = (p: Point): boolean => p[1] >= 0 && p[1] <= 100 && SIDES.some((sd) => onSide(p, sd));

test("Arena Split: where you stand in a tower sends you where you need to go", () => {
  for (const side of SIDES)
    for (const end of ENDS)
      for (const portalSide of [...SIDES, null]) {
        const portal = portalSide ? portalAt(portalSide, end === "north" ? "south" : "north", "west") : null,
          sc = splitTowers("H1", side, end, portal ? { portal } : null, "west"),
          z = zoneOf(stepZone(sc.steps[0], [])),
          p = zoneCenter(z),
          c = SPLIT_TOWER[side][end],
          to = landing(c, p),
          what = `${side} ${end} portal ${portalSide ?? "none"}`;
        assert.ok(inZone(p, z) && Math.hypot(p[0] - c[0], p[1] - c[1]) <= TOWER_R, `${what}: in the tower`);
        assert.ok(onFloor(to), `${what}: lands on a platform`);
        // A tether lands across from its portal; without one you stay and land at the other end.
        const goal: SplitSide = portalSide ? (portalSide === "west" ? "east" : "west") : side;
        assert.ok(onSide(to, goal), `${what}: lands on the ${goal} platform`);
        if (goal === side) assert.ok(atEnd(to, end === "north" ? "south" : "north"), `${what}: at the other end`);
        // The other half of the tower sends you elsewhere: it is not correct.
        const away: Point = [2 * c[0] - p[0], 2 * c[1] - p[1]];
        assert.isFalse(inZone(away, z), `${what}: only the side facing that way`);
        // Every correct spot in the tower lands you where you need to go, never off the arena.
        for (let dx = -TOWER_R; dx <= TOWER_R; dx += 0.5)
          for (let dy = -TOWER_R; dy <= TOWER_R; dy += 0.5) {
            const q: Point = [c[0] + dx, c[1] + dy];
            if (!inZone(q, z)) continue;
            const t = landing(c, q);
            assert.ok(onFloor(t) && onSide(t, goal), `${what}: (${q}) lands on the ${goal} platform`);
            if (goal === side) assert.ok(atEnd(t, end === "north" ? "south" : "north"), `${what}: (${q}) lands at the other end`);
          }
        // With a tether, it runs from its portal to your mark; without one, none is drawn.
        if (portal) {
          assert.deepEqual(sc.tethers?.you?.portal, portal);
          assert.ok(!sc.overlays.some((o) => o.t === "mark" && o.label === "H1"), `${what}: your mark is the tether's end`);
        } else assert.isUndefined(sc.tethers?.you, what);
      }
});

test("Arena Split: to cross from the SW tower, stand about due east: its SE edge throws you off the arena", () => {
  const sc = splitTowers("H1", "west", "south", { portal: portalAt("west", "north", "west") }, "west"),
    z = zoneOf(stepZone(sc.steps[0], [])),
    c = SPLIT_TOWER.west.south,
    at = (deg: number): Point => [
      c[0] + Math.sin((deg * Math.PI) / 180) * TOWER_R * 0.9,
      c[1] - Math.cos((deg * Math.PI) / 180) * TOWER_R * 0.9,
    ];
  assert.ok(inZone(at(90), z), "due east");
  assert.ok(inZone(at(80), z), "a little north-east");
  assert.isFalse(inZone(at(135), z), "the SE edge");
  assert.isFalse(onFloor(landing(c, at(135))), "from the SE edge you land off the arena");
});

test("Arena Split: the first towers are your light party's, at your role's end, and send you the way you need", () => {
  for (const s of SLOTS)
    for (const portalSide of [...SIDES, null]) {
      const portal = portalSide ? portalAt(portalSide, "north", "west") : null,
        sc = firstTowersScene(s, portal ? { portal } : null, "west"),
        p = zoneCenter(zoneOf(stepZone(sc.steps[0], []))),
        home: SplitSide = partyOf(s).lp === 1 ? "west" : "east",
        // Tanks and ranged north, healers and melee south (Hector No Buddies).
        end = partyOf(s).role === "Tank" || partyOf(s).role === "Ranged" ? "north" : "south",
        to = landing(SPLIT_TOWER[home][end], p),
        goal: SplitSide = portalSide ? (portalSide === "west" ? "east" : "west") : home;
      assert.ok(onSide(p, home) && atEnd(p, end), `${s}: your tower`);
      assert.ok(onFloor(to) && onSide(to, goal), `${s} portal ${portalSide}: lands on the ${goal} platform`);
      if (!portal) assert.ok(atEnd(to, end === "north" ? "south" : "north"), `${s}: no tether, land at the other end`);
    }
});

test("Arena Split: the towers are in the quadrant you ended in", () => {
  for (const side of SIDES)
    for (const end of ENDS) {
      const towers = zoneCenter(zoneOf(stepZone(splitTowers("H1", side, end, null, "west").steps[0], []))),
        avalanche = zoneCenter(zoneOf(stepZone(avalancheScene("H1", side, end, "west", "north").steps[0], [])));
      for (const p of [towers, avalanche]) assert.ok(onSide(p, side) && atEnd(p, end));
    }
});

test("Arcadion Avalanche: the towers send you to the platform he does not face", () => {
  for (const side of SIDES)
    for (const end of ENDS)
      for (const face of SIDES) {
        const p = zoneCenter(zoneOf(stepZone(avalancheScene("H1", side, end, face, "north").steps[0], []))),
          to = landing(SPLIT_TOWER[side][end], p);
        assert.ok(onFloor(to) && onSide(to, face === "west" ? "east" : "west"), `${side} ${end}, he faces ${face}`);
      }
});

test("Arcadion Avalanche: the far end of the platform he does not face, away from his turn", () => {
  for (const face of SIDES)
    for (const swing of ENDS) {
      const p = zoneCenter(zoneOf(avalancheScene("H2", "west", "north", face, swing).steps[1].z));
      assert.ok(onSide(p, face === "west" ? "east" : "west"), "behind him");
      assert.ok(atEnd(p, swing === "north" ? "south" : "north") && Math.abs(p[1] - 50) > 30, "the far end");
    }
});

test("Powerful Gust: each tornado cones its two baits, support on its left and DPS on its right, facing in", () => {
  assert.equal(TORNADO_BAITS.length, 4);
  for (const { tornado: t, support, dps } of TORNADO_BAITS) {
    // Facing in from the tornado, left of the way you face is a negative cross product (y grows down).
    const inward: Point = [50 - t[0], 50 - t[1]];
    const side = (p: Point): number => inward[0] * (p[1] - t[1]) - inward[1] * (p[0] - t[0]);
    assert.isBelow(side(support), 0, `the support at ${t} is on its left`);
    assert.isAbove(side(dps), 0, `the DPS at ${t} is on its right`);
    for (const p of [support, dps]) assert.isAbove(dist(p, t), TORNADO_R, `the bait at ${p} stands outside the tornado at ${t}`);
  }
  const cones = GUST_CONES.flatMap((o) => (o.t === "poly" ? [o.pts] : []));
  assert.equal(cones.length, 8, "eight cones");
  assert.equal(GUST_CONES.filter((o) => o.t === "aim").length, 8, "an arrow in each cone");
  const baits = TORNADO_BAITS.flatMap(({ tornado, support, dps }) => [
    [tornado, support],
    [tornado, dps],
  ]);
  baits.forEach(([t, p], i) => {
    const [apex, , middle] = cones[i];
    assert.deepEqual(apex, t, "the cone starts at its tornado");
    assert.closeTo(angOf([middle[0] - t[0], middle[1] - t[1]]), angOf([p[0] - t[0], p[1] - t[1]]), 1e-9, "and points at its bait");
  });
  const tornado = DRILLS.find((m) => m.id === "m-tornado");
  for (const s of SLOTS) {
    const step = tornado?.build(s, null).steps[0];
    assert.deepEqual(step?.reveal, GUST_CONES, `${s} sees all eight cones after answering`);
    const me = zoneCenter(zoneOf(step?.z));
    // A support (tank or healer) baits on a tornado's support side, a DPS on its DPS side.
    const spot = (b: (typeof TORNADO_BAITS)[number]): Point =>
      partyOf(s).role === "Healer" || partyOf(s).role === "Tank" ? b.support : b.dps;
    assert.isTrue(
      TORNADO_BAITS.some((b) => spot(b)[0] === me[0] && spot(b)[1] === me[1]),
      `${s} baits on the side of their role`,
    );
    const into = TORNADO_BAITS.find((b) => spot(b) === me)?.tornado ?? [50, 50];
    const toward = (k: number): Point => [me[0] + (into[0] - me[0]) * k, me[1] + (into[1] - me[1]) * k];
    const z = zoneOf(step?.z);
    assert.isTrue(inZone(me, z), `${s}'s bait spot counts`);
    assert.isFalse(inZone(toward(0.3), z), `${s}: a click inside the tornado does not count`);
    assert.isAtLeast(dist(toward(0.1), into), TORNADO_R, `${s}: just short of the tornado's edge…`);
    assert.isTrue(inZone(toward(0.1), z), "…still counts");
  }
});

test("the number waymarks are the Kindred Outside preset, the set Hector's video uses", () => {
  // The preset in game coordinates (naurffxiv's M11S page); the arena's middle is (100, 100).
  const preset: Record<string, [number, number]> = { "1": [84, 89], "2": [116, 89], "3": [116, 111], "4": [84, 111] };
  for (const w of WAYMARKS.filter((m) => m.sq)) {
    const [x, z] = preset[w.id];
    assert.deepEqual([w.x, w.y], [(x - 80) * 2.5, (z - 80) * 2.5], `waymark ${w.id}`);
  }
});

test("Arena Split: when the tethers go off, a line runs from each portal through its player", () => {
  for (const tether of [true, false]) {
    const sc = splitRound("H1", {
        tether,
        side: "west",
        end: "south",
        covered: "inner",
        endsSide: "east",
        plan: lineupPlan("H1", tether, { side: "west", end: "south" }),
      }),
      lineup = sc.steps[sc.steps.length - 1],
      reveal = lineup.reveal ?? [],
      lines = reveal.flatMap((o) => (o.t === "band" && o.w === 25 ? [o] : [])),
      breaths = reveal.flatMap((o) => (o.t === "band" && o.w === 15 && o.x === 50 && o.y === 50 ? [o] : []));
    assert.equal(lines.length, 4, "every tether's line, 10 yalms wide (BossMod)");
    assert.equal(breaths.length, 4, "every marker's Fire Breath, 6 yalms wide from the boss (BossMod)");
    assert.equal(reveal.filter((o) => o.t === "band").length, 8, "no other lines");
    // The markers other than you show at the lineup: every other player with no tether.
    const markers = Object.keys(lineup.party ?? {}).filter((l) => !(l in (sc.tethers?.party ?? {})));
    assert.equal(markers.length, tether ? 4 : 3, "the other markers");
    // The tethers resolve as their lines go off.
    assert.equal(sc.tethers?.resolve, sc.steps.length - 1, "the tethers resolve at the lineup");
    // Your own line (or Fire Breath) goes through you; the others' lines and the other markers'
    // Fire Breath are the ones to miss.
    const hits = (lineup.hits ?? []).filter((o) => o.t === "band");
    assert.equal(hits.filter((o) => o.w === 25).length, tether ? 3 : 4);
    assert.equal(hits.filter((o) => o.w === 15).length, tether ? 4 : 3);
  }
});

test("Arena Split: no correct tether spot stands in Fire Breath or sends your line through a player", () => {
  const inBand = (p: Point, b: { x: number; y: number; x2: number; y2: number; w: number }): boolean => {
    const L = Math.hypot(b.x2 - b.x, b.y2 - b.y),
      u: Point = [(b.x2 - b.x) / L, (b.y2 - b.y) / L];
    const t = (p[0] - b.x) * u[0] + (p[1] - b.y) * u[1],
      s = -(p[0] - b.x) * u[1] + (p[1] - b.y) * u[0];
    return t > 0 && t < L && Math.abs(s) < b.w / 2;
  };
  for (const side of ["west", "east"] as const)
    for (const end of ["north", "south"] as const)
      for (const covered of ["inner", "outer"] as const)
        for (const endsSide of ["west", "east"] as const) {
          const lineup = splitRound("H1", { tether: true, side, end, covered, endsSide, plan: lineupPlan("H1", true, { side, end }) })
            .steps[4];
          const zone = lineup.zf?.([]),
            portal = portalAt(side === "west" ? "east" : "west", end === "north" ? "south" : "north", endsSide);
          assert.ok(zone && "fn" in zone);
          // The four markers, each at the best spot of its own drill in this pattern, each with
          // its Fire Breath.
          const markers = (["west", "east"] as const).flatMap((sd) =>
            (["north", "south"] as const).map((e) => {
              const half: SplitHalf = sd === side ? covered : covered === "inner" ? "outer" : "inner";
              const own = splitRound("H1", {
                tether: false,
                side: sd,
                end: e,
                covered: half,
                endsSide,
                plan: lineupPlan("H1", false, { side: sd, end: e }),
              });
              const z = own.steps[3].zf?.([]);
              assert.ok(z);
              return zoneCenter(z);
            }),
          );
          const hits = [...(lineup.hits ?? []).flatMap((o) => (o.t === "band" ? [o] : [])), ...markers.map((m) => fireBreath([50, 50], m))];
          // The other tethered players, where they stand at the lineup.
          const players = [
            ...Object.entries(lineup.party ?? {}).flatMap(([l, p]): Point[] =>
              p !== "you" && lineupPlan("H1", true, { side, end })[l as SlotName]?.tether ? [p] : [],
            ),
            ...markers,
          ];
          const pattern = `${side} ${end}, portal lines ${covered}, ends ${endsSide}`;
          for (let x = 0; x <= 100; x += 1)
            for (let y = 0; y <= 100; y += 0.5) {
              const p: Point = [x, y];
              if (!zone.fn(p)) continue;
              assert.notOk(
                hits.some((b) => inBand(p, b)),
                `${pattern}: (${x}, ${y}) stands in a line`,
              );
              const own = wrathLine(portal, p);
              assert.notOk(
                players.some((q) => inBand(q, own)),
                `${pattern}: from (${x}, ${y}) your line hits a player`,
              );
            }
        }
});

test("each Arena Split tower shows how many players soak it, as its drill says", () => {
  for (const id of ["m-split-tower", "m-split-towers2", "m-avalanche"]) {
    const d = DRILLS.find((x) => x.id === id);
    assert.ok(d?.soak, `${id} has a soak count`);
    const towers = d.build("H1", d.variants?.[0] ?? null).overlays.filter((o) => o.t === "tower");
    assert.isAbove(towers.length, 0, `${id} draws its towers`);
    for (const t of towers) assert.equal(t.soak, d.soak, id);
  }
});

test("each Arena Split tower step shows the four towers going off and your knockback after the answer", () => {
  for (const id of ["m-split-tower", "m-split-towers2", "m-avalanche"]) {
    const d = DRILLS.find((x) => x.id === id);
    if (!d) throw new Error(`missing drill ${id}`);
    for (const v of d.variants ?? [null]) {
      const step = d.build("H1", v).steps[0],
        reveal = step.reveal ?? [];
      assert.equal(reveal.filter((o) => o.t === "aoe").length, 4, `${id} ${v}: the four towers go off`);
      const push = reveal.filter((o) => o.t === "knockback");
      assert.equal(push.length, 1, `${id} ${v}: your knockback`);
      assert.ok(step.knock && push[0].t === "knockback", `${id} ${v}: a knockback step`);
      const from = step.knock.from;
      assert.isBelow(Math.hypot(push[0].x - from[0], push[0].y - from[1]), TOWER_R, `${id} ${v}: it starts in your tower`);
      assert.equal(step.hits?.length, 3, `${id} ${v}: only the other towers must miss you`);
    }
  }
});

test("Practice puts your tether's portal at a tower in the half away from where you land, as the full fight does", () => {
  for (const id of ["m-split-tower", "m-split-towers2"]) {
    const d = DRILLS.find((x) => x.id === id);
    if (!d) throw new Error(`missing drill ${id}`);
    for (let i = 0; i < 40; i++) {
      const sc = withSeed(`T${i}`, () => d.build("H1", "tether")),
        portal = sc.tethers?.you?.portal,
        step = sc.steps[0];
      if (!portal || !step.knock) throw new Error(`${id}: no tether or knockback`);
      const to = landing(step.knock.from, zoneCenter(zoneOf(stepZone(step, []))));
      assert.ok(atEnd(portal, to[1] < 50 ? "south" : "north"), `${id} T${i}: the portal is in the other half`);
    }
  }
});

// Ecliptic Stampede with no puddles (Hector's Fixed Stampede mini-guide): your tether ends in the
// corner opposite your portal, then clockwise, and the fireball follows that corner.
test("Ecliptic with no puddles: the tether goes opposite the portal, then clockwise", () => {
  const PORTAL = { sw: "north", nw: "east", ne: "south", se: "west" } as const;
  for (const corner of ECL_CORNERS)
    for (const s of ["H1", "H2"] as const) {
      const sc = withSeed("ECL1", () => eclipticFreeScene(s, corner, "nw-se"));
      const tether = sc.steps[3];
      assert.include(tether.q, `the ${PORTAL[corner]} portal`, `${s} ${corner}: the portal`);
      assert.equal(tether.a[0], `The ${corner.toUpperCase()} corner.`);
      assert.ok(tether.stand && inZone(tether.stand, tether.z ?? { c: [0, 0], r: 0 }), `${corner}: the corner spot is correct`);
      const east = corner === "ne" || corner === "se";
      assert.ok(
        eclTwoWayScene(corner, "nw-se", eclPlanFor(s, corner, "nw-se")).steps[0].a[0].startsWith(
          east ? "The east Line Stack" : "The west Line Stack",
        ),
      );
      assert.ok(eclFourWayScene(corner, "nw-se", eclPlanFor(s, corner, "nw-se")).steps[0].a[0].startsWith(corner.toUpperCase()));
    }
});

// Ecliptic Stampede's start (wtfdig, Hector's guide): each marked player takes the safe corner on
// their side; with both on one side, the one closer to the proximity AoE crosses.
test("Ecliptic: a healer marked with a ranged goes south; with both healers, the one by the proximity AoE goes north", () => {
  const WALL = {
    "nw-se": { H1: { H2: "south", R1: "south", R2: "south" }, H2: { H1: "north", R1: "south", R2: "south" } },
    "ne-sw": { H1: { H2: "north", R1: "south", R2: "south" }, H2: { H1: "south", R1: "south", R2: "south" } },
  } as const;
  for (const s of ["H1", "H2"] as const) {
    const starts = eclStarts(s);
    assert.equal(starts.length, 12);
    assert.equal(starts.filter((e) => eclWallOf(s, e) === "none").length, 6, `${s}: marked in half the starts`);
    for (const e of starts)
      if (e.partner) {
        const want: unknown = Reflect.get(WALL[e.meteors][s], e.partner);
        assert.equal(eclWallOf(s, e), want, `${s} with ${e.partner}, proximity AoEs ${e.meteors}`);
      }
  }
});

test("Ecliptic: the puddles start at the safe corner's end of the wall and walk away from it", () => {
  for (const [meteors, partner, s, line, west] of [
    ["nw-se", "H1", "H2", "The north wall, in line with B.", true],
    ["nw-se", "R1", "H1", "The south wall, in line with D.", false],
    ["ne-sw", "H2", "H1", "The north wall, in line with D.", false],
    ["ne-sw", "R2", "H2", "The south wall, in line with B.", true],
  ] as const) {
    const sc = eclipticScene(s, { meteors, partner });
    const first = sc.steps[1];
    assert.equal(first.a[0], line, `${s} with ${partner}, ${meteors}`);
    assert.include(first.q, meteors === "nw-se" ? "NW and SE" : "NE and SW");
    const xs = sc.steps.slice(1, 5).map((st) => st.stand?.[0] ?? Number.NaN);
    for (let i = 1; i < xs.length; i++) assert.ok(west ? xs[i] < xs[i - 1] : xs[i] > xs[i - 1], `${line}: walks ${west ? "west" : "east"}`);
    // The proximity AoEs land in the two named corners as the markers come, one in each.
    const dots = (sc.steps[1].cue ?? []).flatMap((o) => (o.t === "aoe" ? [[o.x < 50, o.y < 50]] : []));
    assert.sameDeepMembers(
      dots,
      meteors === "nw-se"
        ? [
            [true, true],
            [false, false],
          ]
        : [
            [false, true],
            [true, false],
          ],
    );
  }
});

// The proximity AoEs go off with the first puddle, so no later step draws them.
test("Ecliptic: the proximity AoEs show on step 1 only, in every Ecliptic Stampede drill", () => {
  const scenes: [string, Scene][] = [
    ["marked", eclipticScene("H1", { meteors: "nw-se", partner: "R1" })],
    ["not marked", withSeed("P1", () => eclipticFreeScene("H2", "ne", "ne-sw"))],
    ["melee", withSeed("P2", () => meleeEclScene("M1", "nw-se"))],
    ["tank", withSeed("P3", () => tankEclScene("MT", "sw", "ne-sw"))],
  ];
  for (const [name, sc] of scenes) {
    const cued = sc.steps.flatMap((st, i) => (st.cue ?? []).flatMap((o) => (o.t === "aoe" ? [{ i, until: o.until }] : [])));
    assert.deepEqual(
      cued,
      [
        { i: 1, until: 1 },
        { i: 1, until: 1 },
      ],
      name,
    );
  }
});

test("Ecliptic with no puddles: H1 always goes clockwise, H2 only when H1 is marked", () => {
  for (let i = 0; i < 40; i++) {
    const h1 = withSeed(`E${i}`, () => eclipticFreeScene("H1", "ne", "nw-se"));
    assert.equal(h1.steps[2].a[1], "H1 always takes the first two-player tower clockwise from A.");
    const h2 = withSeed(`E${i}`, () => eclipticFreeScene("H2", "ne", "nw-se"));
    const h1Marked = h2.steps[1].q.includes("H1");
    assert.equal(h2.steps[2].a[1].includes("you go clockwise"), h1Marked, h2.steps[1].q);
  }
});

test("Two-way Fireball: only the melee stand on the hitbox; a marked player is just outside it, a tethered one farther out", () => {
  const out = (x: number, east: boolean): [number, number] => [east ? 50 + x : 50 - x, 50];
  for (const [place, east] of [
    ["north", false],
    ["south", true],
  ] as const) {
    const z = zoneOf(eclTwoWayScene(place, "nw-se", eclPlanFor("H1", place, "nw-se")).steps[0].z);
    assert.notOk(inZone(out(11.5, east), z), `${place}: on the hitbox is the melee's spot`);
    assert.ok(inZone(out(16, east), z), `${place}: just outside the hitbox`);
    assert.notOk(inZone(out(26, east), z), `${place}: too far, behind the tethered players`);
  }
  for (const [corner, east] of [
    ["nw", false],
    ["se", true],
  ] as const) {
    const z = zoneOf(eclTwoWayScene(corner, "nw-se", eclPlanFor("H1", corner, "nw-se")).steps[0].z);
    assert.notOk(inZone(out(16, east), z), `${corner}: the marked player's spot is in front of you`);
    assert.ok(inZone(out(20, east), z), `${corner}: behind the players by the boss`);
  }
});

test("Heartbreak Kick with the tanks: out of the tower is one ring with the tower as its hole", () => {
  const drill = DRILLS.find((d) => d.id === "m-hb");
  if (!drill) throw new Error("missing m-hb");
  const z = zoneOf(drill.build("H1", "tanks").steps[0].z);
  if (!("fn" in z)) throw new Error("a rule zone");
  assert.equal(z.show.length, 1, "one shape");
  const ring = z.show[0];
  assert.ok("poly" in ring && ring.hole, "the tower is a hole, so no line joins the two edges");
  drawnMatchesRule(z);
});

test("Arena Split lineup: an incorrect click says what is wrong there", () => {
  // The owner's screenshot: a tether on the west platform, your end south, the portal lines over
  // its outer half, H2's marker at waymark 4.
  const sc = splitRound("H1", {
      tether: true,
      side: "west",
      end: "south",
      covered: "outer",
      endsSide: "east",
      plan: lineupPlan("H1", true, { side: "west", end: "south" }, ["MT", "OT", "H2", "M1", "M2", "R1", "R2"]),
    }),
    results: StepResult[] = [];
  for (const st of sc.steps.slice(0, -1)) {
    const p = zoneCenter(zoneOf(stepZone(st, results)));
    results.push({ p, correct: true, z: zoneOf(stepZone(st, results)), drop: st.drop ? p : null });
  }
  const lineup = sc.steps.at(-1);
  if (!lineup?.whyNot) throw new Error("the lineup step names what hits you");
  const why = (p: Point): string | undefined => lineup.whyNot?.(p, results);
  assert.equal(why([11, 99]), "From there, your tether line hits H2.", "the click from the owner's screenshot");
  assert.equal(why([3, 95]), "The portal lines hit you there.");
  assert.equal(why([20, 93]), "Go right up to the south wall.");
  assert.equal(why([20, 5]), "Stretch your tether across: north portal, south end.");
  assert.equal(why([70, 95]), "That is not your platform.");
  assert.equal(why([0, 95]), "The portal lines hit you there.");
  const puddle = results.at(-1)?.drop;
  if (!puddle) throw new Error("no third puddle");
  assert.equal(why(puddle), "The third puddle is still there.");
  // answerStep keeps the reason with an incorrect result, and none with a correct one.
  assert.equal(answerStep(sc, 0, results, [11, 99])?.why, "From there, your tether line hits H2.");
  assert.isUndefined(answerStep(sc, 0, results, zoneCenter(zoneOf(stepZone(lineup, results))))?.why);
});

test("Arena Split lineup: a marker off the waymark's corner is told where to stand", () => {
  const d = DRILLS.find((x) => x.id === "m-split-fire");
  if (!d) throw new Error("missing drill m-split-fire");
  const code = ["2222", "2345", "3K7Q", "4ZZ9", "5MPA", "6BXR"].find((c) =>
    buildPattern(d, "H1", c).scene.setup?.[0].startsWith("No tether"),
  );
  if (!code) throw new Error("no marker pattern");
  const sc = buildPattern(d, "H1", code).scene,
    lineup = sc.steps.at(-1),
    side = sc.setup?.[0].includes("west") ? "west" : "east",
    end = sc.setup?.[1].includes("north") ? "north" : "south";
  // In the middle of your end, on your platform, clear of the wall and the waymark: not the corner.
  const mid: Point = [(PLATFORM_X[side][0] + PLATFORM_X[side][1]) / 2, end === "north" ? 40 : 60];
  assert.match(lineup?.whyNot?.(mid, []) ?? "", /^Stand at waymark \d's wall-side corner\.$|hits you there\.$/);
});

test("Void Stardust, Comet: you see a spread circle on you and on each tank and melee spot", () => {
  const st = voidAgain("H1", true, { x: 50, y: 50, f: 0 }).steps[3];
  const shown = st.revealAt?.([20, 50]) ?? [];
  assert.equal(shown.length, 5);
  assert.equal(st.hits?.length, 4, "only the other players' circles must miss you");
  const spread = ATTACK.circle([0, 0], bossmod("CometSpread").range);
  for (const o of shown) assert.equal(o.t === "aoe" ? o.r : null, spread.t === "aoe" ? spread.r : undefined, "each is a Comet spread");
});

test("Void Stardust ending in a stack: a healer has the marker from the stack step", () => {
  const A = buildAssault2("H1");
  const first = voidIntoWeapons("H1", false, A, "H2").headMark;
  assert.deepInclude(first, { you: false, at: 4, follow: true });
  assert.equal(first?.on.label, "H2");
  const second = voidAgain("H1", false, A.states[3], "H1").headMark;
  assert.deepInclude(second, { you: true, at: 3 });
  assert.deepInclude(
    voidIntoWeapons("H1", true, A, "H2").headMark,
    { you: true, at: 4, marker: "spread", all: true },
    "a spread puts a spread marker on every player",
  );
});

test("Void Stardust into the second weapons: at the first weapon step the boss faces it", () => {
  const A = buildAssault2("H1"),
    sc = voidIntoWeapons("H1", true, A);
  assert.isNull(sc.bossAt?.(4).f ?? null, "no facing during the puddles and the spread");
  assert.deepInclude(sc.bossAt?.(5), { x: 50, y: 50, f: A.W[0].a });
});

test("Arcadion Avalanche: the slam covers your platform but its far outer corner, which is the correct area", () => {
  for (const swing of ["north", "south"] as const) {
    // He grabs the east platform, so you are on the west one; the far end is away from his turn.
    const st = avalancheScene("H1", "west", "north", "east", swing).steps[1];
    const slam = st.hits?.[0],
      safe = st.z;
    if (!slam || !safe) throw new Error("no slam or safe area");
    const [x0, x1] = PLATFORM_X.west,
      far = swing === "north" ? 99 : 1;
    // Every spot on the platform is in the slam or in the safe corner, and none in both.
    for (let x = x0 + 1; x < x1; x += 4)
      for (let y = 1; y < 100; y += 4) {
        const p: Point = [x, y];
        assert.notEqual(attackHits(slam, p), inZone(p, safe), String(p));
      }
    assert.isTrue(inZone([x0 + 1, far], safe), "the far outer corner is safe");
    assert.isFalse(inZone([x1 - 1, far], safe), "the far corner by the boss is not");
  }
});

test("only the healers and ranged play Ecliptic Stampede's puddles", () => {
  const puddles = DRILLS.find((d) => d.id === "m-ecl-start");
  if (!puddles) throw new Error("missing drill m-ecl-start");
  assert.deepEqual(
    (["MT", "H1", "M1", "M2", "R1"] as const).filter((s) => drillFor(puddles, s)),
    ["H1", "R1"],
  );
  for (const d of DRILLS.filter((x) => !x.roles)) assert.isTrue(drillFor(d, "M1"), d.id);
});

test("Arena Split round 1: a tower pair with no tethers ends at both ends, and each slot learns both ways", () => {
  for (const s of SLOTS) {
    const seen = new Set<boolean>();
    for (let i = 0; i < 200; i++) {
      const { plans } = withSeed(`pair${i}`, () => randomSplit(s, false));
      const pair = roundPair(s, plans);
      if (!pair) continue;
      seen.add(pair.walk);
      assert.notEqual(plans.r1[s].end, plans.r1[pair.who].end, `${s} and ${pair.who} take one end each`);
    }
    assert.deepEqual([...seen].sort(), [false, true], `${s} sometimes stays and sometimes walks`);
  }
});

test("Meteorain: every correct melee drop is 6 yalms from every correct healer drop, so no two rocks explode", () => {
  // The drop is the second step of each set's drill: the melee's in the first, the healers' in the second.
  const dropZone = (id: string, s: SlotName): Zone => zoneOf(DRILLS.find((d) => d.id === id)?.build(s, null).steps[1].z);
  const points = (z: Zone): Point[] => {
    const out: Point[] = [];
    for (let x = 0; x <= 100; x += 0.5) for (let y = 0; y <= 100; y += 0.5) if (inZone([x, y], z)) out.push([x, y]);
    return out;
  };
  const melee = [...points(dropZone("m-meteor-1", "M1")), ...points(dropZone("m-meteor-1", "M2"))];
  const healers = [...points(dropZone("m-meteor-2", "H1")), ...points(dropZone("m-meteor-2", "H2"))];
  for (const a of melee) for (const b of healers) assert.isAtLeast(dist(a, b), ROCK_GAP, `(${a}) and (${b})`);
});
