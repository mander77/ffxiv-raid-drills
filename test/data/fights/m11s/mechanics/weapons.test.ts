// M11S drills of mechanics/weapons/: Assault Evolved, Ultimate Trophy Weapons, Raw Steel Trophy and Powerful Gust.
import { assert, test } from "vitest";
import { ATTACK, TORNADO_R } from "../../../../../src/data/fights/m11s/attacks";
import { drillById } from "../../../../../src/data/fights/m11s/drills";
import {
  assaultScene,
  buildAssault,
  buildAssault2,
  buildUltimate,
  GUST_CONES,
  type JumpSet,
  TORNADO_BAITS,
  ultimateScene,
} from "../../../../../src/data/fights/m11s/mechanics/weapons";
import { TORNADO_BAIT_OF } from "../../../../../src/data/fights/m11s/mechanics/weapons/plan";
import { AXE_JUMP_RULE } from "../../../../../src/data/fights/m11s/rules";
import { bossmod } from "../../../../../src/data/fights/m11s/sources";
import { angOf, dist, inZone, zoneCenter } from "../../../../../src/lib/geometry";
import { partyOf, READY_ROLES } from "../../../../../src/lib/party";
import { facingNext, jumpsNext } from "../../../../../src/lib/scene";
import { stepZone } from "../../../../../src/lib/scoring";
import type { Overlay, Point, PolyShape, Role, Scene } from "../../../../../src/types";
import { eachOf } from "../../../../codes";
import { MANY_FIGHTS_TIMEOUT } from "../../../../fights";
import { ASSAULT_CODES, ULTIMATE_CODES } from "../../../../m11sCodes";
import { drawnMatchesRule, zoneOf } from "../../../../zones";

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

test("Assault Evolved: the setup says, before you answer, that this axe is a Party Stack", () => {
  // Raw Steel Trophy's axe is a spread, so a player who learned it first must read the difference.
  for (const role of READY_ROLES) {
    const sc = assaultScene(buildAssault(role), role);
    assert.include(sc.setup, AXE_JUMP_RULE, `${role} setup`);
    assert.include(sc.rule, AXE_JUMP_RULE, `${role} rule`);
    assert.isAtMost(sc.setup.length, 5, `${role}: the setup stays five lines at most`);
  }
  assert.match(AXE_JUMP_RULE, /Party Stack.*Raw Steel Trophy/);
  assert.include(ultimateScene(buildUltimate("H1")).rule, AXE_JUMP_RULE, "Ultimate Trophy Weapons rule");
});

test("Assault Evolved, second set: the boss does not point at the first weapon", () => {
  assert.isNull(buildAssault2("H1").states[0].f);
});

// Both sets: cactbot's "R11S Trophy Weapons" trigger reads the order from the weapons' facing.
const ASSAULT_SETS: Record<string, (role: Role) => JumpSet> = { "first set": buildAssault, "second set": buildAssault2 };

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
const SET_BUILDERS: Record<string, [(role: Role) => JumpSet, readonly string[]]> = {
  buildAssault: [buildAssault, ASSAULT_CODES],
  buildAssault2: [buildAssault2, ASSAULT_CODES],
  buildUltimate: [buildUltimate, ULTIMATE_CODES],
};

test("jump sets: H1 stands at the scythe butt, H2 at the blade end", () => {
  for (const [name, [build, codes]] of Object.entries(SET_BUILDERS))
    eachOf(codes, () => {
      for (const role of READY_ROLES) {
        const R = build(role);
        R.W.forEach((w, k) => {
          if (w.type !== "scythe") return;
          // A type predicate: after find, TypeScript knows g is a scythe overlay with ux, uy and so on.
          const g = R.overlays.find((o): o is Extract<Overlay, { t: "scythe" }> => o.t === "scythe" && o.spawn === k);
          if (!g) throw new Error(`${name}: no scythe drawn`);
          const butt: Point = [g.x - g.ux * 10, g.y - g.uy * 10],
            blade: Point = [g.x + g.ux * 8, g.y + g.uy * 8];
          const z = zoneOf(R.steps[k].zone);
          assert.equal(inZone(butt, z), role === "H1", name);
          assert.equal(inZone(blade, z), role === "H2", name);
        });
      }
    });
});

test("weapon runs: the sword pocket is behind the boss, never on him", () => {
  for (const [name, [build, codes]] of Object.entries(SET_BUILDERS))
    eachOf(codes, () => {
      for (const role of READY_ROLES) {
        const R = build(role);
        R.W.forEach((w, k) => {
          if (w.type !== "sword") return;
          const z = zoneOf(R.steps[k].zone),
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
          const lp1 = partyOf(role).lp === 1;
          assert.equal(left > 0, lp1, `${name}: ${role} on the boss's ${lp1 ? "left" : "right"}`);
        });
      }
    });
});

test("weapon runs: the sword's best spot is 2 yalms clear of both arms of the cross", () => {
  for (const [name, [build, codes]] of Object.entries(SET_BUILDERS))
    eachOf(codes, () => {
      for (const role of READY_ROLES) {
        const R = build(role);
        R.W.forEach((w, k) => {
          if (w.type !== "sword") return;
          const st = R.steps[k],
            boss = R.states[k + 1];
          if (!st.stand) throw new Error(`${name}: a sword step has no best spot`);
          assert.ok(inZone(st.stand, zoneOf(st.zone)), `${name}: the best spot is in the pocket`);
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
              assert.ok(inZone(far, zoneOf(st.zone)), `${name}: ${k} units farther out is still in the pocket`);
          }
          // Not on the corner: a circle of 4.5 units around the spot is all inside the pocket, so it is
          // clear of both arms of the cross.
          for (let a = 0; a < 360; a += 22.5) {
            const r = (a * Math.PI) / 180,
              p: Point = [st.stand[0] + 4.5 * Math.cos(r), st.stand[1] + 4.5 * Math.sin(r)];
            assert.ok(inZone(p, zoneOf(st.zone)), `${name}: the spot is too close to an arm of the cross`);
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
      U.W.slice(2).map((w) => [
        ...(TORNADO_BAITS.find((b) => Math.hypot(b.tornado[0] - w.p[0], b.tornado[1] - w.p[1]) < 10)?.tornado ?? []),
      ]),
      "each tornado shows where the Tornadoes drill has it",
    );
    assert.isNull(U.states[0].f, "the boss does not point at the first weapon");
  });
});

test("Ultimate Trophy Weapons: no correct spot is in a tornado already on the floor", { timeout: MANY_FIGHTS_TIMEOUT }, () => {
  // Every weapon order: two shuffles of three, and both directions.
  for (const role of READY_ROLES)
    eachOf(ULTIMATE_CODES, () => {
      const U = buildUltimate(role);
      const floor: Point[] = [];
      U.steps.forEach((st, k) => {
        const z = zoneOf(st.zone);
        for (const t of floor)
          for (let r = 0; r < TORNADO_R; r += 1)
            for (let a = 0; a < 360; a += 15) {
              const p: Point = [t[0] + r * Math.sin((a * Math.PI) / 180), t[1] - r * Math.cos((a * Math.PI) / 180)];
              assert.notOk(inZone(p, z), `${role}, ${U.cw ? "cw" : "ccw"}, step ${k + 1} (${U.W[k].type}): (${p}) is in a tornado`);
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
    const shown = zoneOf(U.steps[4].zone);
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

test("Raw Steel Trophy axe: the spread area stays a spread away from the other spread spots", () => {
  const drill = drillById("m-raw-axe");
  // The tanks do not spread: they stack in front for the tank buster.
  for (const role of READY_ROLES.filter((x) => partyOf(x).jobType !== "Tank")) {
    const z = zoneOf(stepZone(drill.build(role, null).steps[0], []));
    if (!("fn" in z)) throw new Error("the axe spread zone is a rule zone");
    assert.ok(inZone(z.label, z), `${role}: the shown spot`);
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
  const drill = drillById("m-raw-axe");
  const st = drill.build("H1", null).steps[0];
  // Your own spread is drawn on you where you click, the others' on their spots.
  const spot = zoneCenter(zoneOf(st.zone));
  const circles = [...(st.reveal ?? []), ...(st.revealOnSpot?.(spot) ?? [])].filter((o) => o.t === "aoe");
  assert.equal(circles.length, 7, "one Shared Tank Buster and six spreads");
  assert.equal(st.hits?.length, 6, "every hit but your own spread must miss you");
  const r = ATTACK.yalms(bossmod("RawSteelAxeImpact").range);
  for (const c of circles) if (c.t === "aoe") assert.closeTo(c.r, r, 1e-9);
  assert.sameMembers(Object.keys(st.party ?? {}), ["MT", "OT", "H2", "M1", "M2", "R1", "R2"], "every other player has a spot");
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
  const tornado = drillById("m-tornado");
  for (const role of READY_ROLES) {
    const step = tornado?.build(role, null).steps[0];
    // Your own cone follows your click: at your bait spot, the eight cones are all there.
    const mine = step?.revealOnSpot?.(TORNADO_BAIT_OF[role]) ?? [];
    assert.sameDeepMembers([...(step?.reveal ?? []), ...mine], GUST_CONES, `${role} sees all eight cones after answering`);
    const me = zoneCenter(zoneOf(step?.zone));
    // A support (tank or healer) baits on a tornado's support side, a DPS on its DPS side.
    const spot = (b: (typeof TORNADO_BAITS)[number]): Point =>
      partyOf(role).jobType === "Healer" || partyOf(role).jobType === "Tank" ? b.support : b.dps;
    assert.isTrue(
      TORNADO_BAITS.some((b) => spot(b)[0] === me[0] && spot(b)[1] === me[1]),
      `${role} baits on the side of their role`,
    );
    const into = TORNADO_BAITS.find((b) => spot(b) === me)?.tornado ?? [50, 50];
    const toward = (k: number): Point => [me[0] + (into[0] - me[0]) * k, me[1] + (into[1] - me[1]) * k];
    const z = zoneOf(step?.zone);
    assert.isTrue(inZone(me, z), `${role}'s bait spot counts`);
    assert.isFalse(inZone(toward(0.3), z), `${role}: a click inside the tornado does not count`);
    assert.isAtLeast(dist(toward(0.1), into), TORNADO_R, `${role}: just short of the tornado's edge…`);
    assert.isTrue(inZone(toward(0.1), z), "…still counts");
  }
});
