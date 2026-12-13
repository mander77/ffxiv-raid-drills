// M11S drills of mechanics/split/: the Arena Split and Arcadion Avalanche.
import { assert, test } from "vitest";
import {
  fireBreath,
  isStretched,
  PLATFORM_X,
  PORTAL_LINE_X,
  TOWER_KNOCKBACK,
  TOWER_R,
  wrathLine,
} from "../../../../../src/data/fights/m11s/attacks";
import { drillById } from "../../../../../src/data/fights/m11s/drills";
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
} from "../../../../../src/data/fights/m11s/mechanics/split";
import { WAYMARKS } from "../../../../../src/lib/arenaView";
import { attackHits, inZone, isPoint, zoneCenter } from "../../../../../src/lib/geometry";
import { partyOf, READY_ROLES } from "../../../../../src/lib/party";
import { answerStep, buildPattern } from "../../../../../src/lib/practice";
import { stepZone } from "../../../../../src/lib/scoring";
import type { Point, Role, StepResult } from "../../../../../src/types";
import { eachOf, everyPattern } from "../../../../codes";
import { MANY_FIGHTS_TIMEOUT } from "../../../../fights";
import { assertLines } from "../../../../lines";
import { zoneOf } from "../../../../zones";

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
  for (const role of READY_ROLES)
    for (const side of SIDES)
      for (const end of ENDS)
        for (const covered of HALVES)
          for (const tether of [true, false])
            for (const endsSide of SIDES) {
              const sc = splitRound(role, { tether, side, end, covered, endsSide, plan: lineupPlan(role, tether, { side, end }) }),
                what = `${role} ${side} ${end} ${covered} ${tether ? "tether" : "marker"} ${endsSide}`;
              // Answer each step at its shown spot, as the moving marker does.
              const results: StepResult[] = [];
              for (const st of sc.steps) {
                const z = zoneOf(st.zoneFrom ? st.zoneFrom(results) : st.zone),
                  p = zoneCenter(z);
                assert.ok(inZone(p, z), `${what}: ${st.question}`);
                results.push({ spot: p, correct: true, zone: z, drop: st.drop ? p : null });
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
                assert.ok(onSide(results[0].spot, side), `${what}: wait on your platform`);
              }
              const [p1, p2, p3, lineup] = results.slice(k).map((r) => r.spot);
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
                const third = zoneOf(sc.steps[k + 2].zoneFrom?.(results.slice(0, k + 2))),
                  dir = end === "north" ? -1 : 1,
                  far = Array.from({ length: 13 }, (_x, i): Point => [x, p2[1] + dir * (21 - i * 0.5)]).find((q) => inZone(q, third));
                if (!far) continue;
                const worst = [...results.slice(0, k + 2), { ...results[k + 2], p: far, drop: far }],
                  z4 = zoneOf(sc.steps[k + 3].zoneFrom?.(worst));
                assert.ok(inZone(zoneCenter(z4), z4), `${what}: a clear spot is left`);
              }
              for (const st of sc.steps) assertLines(st.answer, sc.setup.join(" "));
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
              const plan = lineupPlan(role, tether, { side, end }),
                lineupParty = sc.steps[k + 3].party ?? {},
                cords = Object.entries(sc.tethers?.party ?? {}).map(([l, portal]) => {
                  const p = lineupParty[l as Role];
                  if (!isPoint(p)) throw new Error(`${what}: ${l} has no lineup spot`);
                  return { portal, p };
                });
              assert.equal(cords.length, tether ? 3 : 4, `${what}: the other tethers`);
              assert.sameMembers(
                Object.keys(sc.tethers?.party ?? {}),
                Object.keys(plan).filter((l) => l !== role && plan[l as Role].tether),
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
          sc = splitTowers("H1", { side, end, tether: portal ? { portal } : null, endsSide: "west" }),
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
  const sc = splitTowers("H1", { side: "west", end: "south", tether: { portal: portalAt("west", "north", "west") }, endsSide: "west" }),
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

test("Arena Split: the first towers are your light party's, at your job type's end, and send you the way you need", () => {
  for (const role of READY_ROLES)
    for (const portalSide of [...SIDES, null]) {
      const portal = portalSide ? portalAt(portalSide, "north", "west") : null,
        sc = firstTowersScene(role, portal ? { portal } : null, "west"),
        p = zoneCenter(zoneOf(stepZone(sc.steps[0], []))),
        home: SplitSide = partyOf(role).lp === 1 ? "west" : "east",
        // Tanks and ranged north, healers and melee south (Hector No Buddies).
        end = partyOf(role).jobType === "Tank" || partyOf(role).jobType === "Ranged" ? "north" : "south",
        to = landing(SPLIT_TOWER[home][end], p),
        goal: SplitSide = portalSide ? (portalSide === "west" ? "east" : "west") : home;
      assert.ok(onSide(p, home) && atEnd(p, end), `${role}: your tower`);
      assert.ok(onFloor(to) && onSide(to, goal), `${role} portal ${portalSide}: lands on the ${goal} platform`);
      if (!portal) assert.ok(atEnd(to, end === "north" ? "south" : "north"), `${role}: no tether, land at the other end`);
    }
});

test("Arena Split: the towers are in the quadrant you ended in", () => {
  for (const side of SIDES)
    for (const end of ENDS) {
      const towers = zoneCenter(zoneOf(stepZone(splitTowers("H1", { side, end, tether: null, endsSide: "west" }).steps[0], []))),
        avalanche = zoneCenter(zoneOf(stepZone(avalancheScene("H1", { side, end, face: "west", swing: "north" }).steps[0], [])));
      for (const p of [towers, avalanche]) assert.ok(onSide(p, side) && atEnd(p, end));
    }
});

test("Arcadion Avalanche: the towers send you to the platform he does not face", () => {
  for (const side of SIDES)
    for (const end of ENDS)
      for (const face of SIDES) {
        const p = zoneCenter(zoneOf(stepZone(avalancheScene("H1", { side, end, face, swing: "north" }).steps[0], []))),
          to = landing(SPLIT_TOWER[side][end], p);
        assert.ok(onFloor(to) && onSide(to, face === "west" ? "east" : "west"), `${side} ${end}, he faces ${face}`);
      }
});

test("Arcadion Avalanche: the far end of the platform he does not face, away from his turn", () => {
  for (const face of SIDES)
    for (const swing of ENDS) {
      const p = zoneCenter(zoneOf(avalancheScene("H2", { side: "west", end: "north", face, swing }).steps[1].zone));
      assert.ok(onSide(p, face === "west" ? "east" : "west"), "behind him");
      assert.ok(atEnd(p, swing === "north" ? "south" : "north") && Math.abs(p[1] - 50) > 30, "the far end");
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
    assert.equal(sc.tethers?.resolveStep, sc.steps.length - 1, "the tethers resolve at the lineup");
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
          const zone = lineup.zoneFrom?.([]),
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
              const z = own.steps[3].zoneFrom?.([]);
              assert.ok(z);
              return zoneCenter(z);
            }),
          );
          const hits = [...(lineup.hits ?? []).flatMap((o) => (o.t === "band" ? [o] : [])), ...markers.map((m) => fireBreath([50, 50], m))];
          // The other tethered players, where they stand at the lineup.
          const players = [
            ...Object.entries(lineup.party ?? {}).flatMap(([l, p]): Point[] =>
              p !== "you" && lineupPlan("H1", true, { side, end })[l as Role]?.tether ? [p] : [],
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
    const d = drillById(id);
    assert.ok(d?.soak, `${id} has a soak count`);
    const towers = d.build("H1", d.variants?.[0] ?? null).overlays.filter((o) => o.t === "tower");
    assert.isAbove(towers.length, 0, `${id} draws its towers`);
    for (const t of towers) assert.equal(t.soak, d.soak, id);
  }
});

test("each Arena Split tower step shows the four towers going off, and your knockback from your click", () => {
  for (const id of ["m-split-tower", "m-split-towers2", "m-avalanche"]) {
    const d = drillById(id);
    for (const v of d.variants ?? [null]) {
      const step = d.build("H1", v).steps[0],
        reveal = step.reveal ?? [];
      assert.equal(reveal.filter((o) => o.t === "aoe").length, 4, `${id} ${v}: the four towers go off`);
      assert.ok(step.knock, `${id} ${v}: a knockback step`);
      // Your knockback is drawn from where you click in your tower.
      const from = step.knock.from,
        click: Point = [from[0] + TOWER_R / 2, from[1]],
        push = (step.revealOnSpot?.(click) ?? []).filter((o) => o.t === "knockback");
      assert.equal(push.length, 1, `${id} ${v}: your knockback`);
      assert.ok(push[0].t === "knockback" && push[0].x === click[0] && push[0].y === click[1], `${id} ${v}: it starts where you click`);
      assert.equal(step.hits?.length, 3, `${id} ${v}: only the other towers must miss you`);
    }
  }
});

test("Practice puts your tether's portal at a tower in the half away from where you land, as the full fight does", () => {
  for (const id of ["m-split-tower", "m-split-towers2"]) {
    const d = drillById(id);
    const build = () => d.build("H1", "tether");
    // One code for each place of your portal and your tower (4 in the first towers, 8 in the second).
    const codes = everyPattern(id === "m-split-tower" ? 4 : 8, () => {
      const sc = build();
      return [sc.tethers?.you?.portal, sc.steps[0].knock?.from];
    });
    eachOf(codes, () => {
      const sc = build(),
        portal = sc.tethers?.you?.portal,
        step = sc.steps[0];
      if (!portal || !step.knock) throw new Error(`${id}: no tether or knockback`);
      const to = landing(step.knock.from, zoneCenter(zoneOf(stepZone(step, []))));
      assert.ok(atEnd(portal, to[1] < 50 ? "south" : "north"), `${id}: the portal is in the other half`);
    });
  }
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
    results.push({ spot: p, correct: true, zone: zoneOf(stepZone(st, results)), drop: st.drop ? p : null });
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
  const d = drillById("m-split-fire");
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

test("Arcadion Avalanche: the slam covers your platform but its far outer corner, which is the correct area", () => {
  for (const swing of ["north", "south"] as const) {
    // He grabs the east platform, so you are on the west one; the far end is away from his turn.
    const st = avalancheScene("H1", { side: "west", end: "north", face: "east", swing }).steps[1];
    const slam = st.hits?.[0],
      safe = st.zone;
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

test("Arena Split round 1: a tower pair with no tethers ends at both ends, and each role learns both ways", () => {
  for (const role of READY_ROLES) {
    const seen = new Set<boolean>();
    /** The tower pair a round 1 gives you, if any, and the ends you and your partner take. */
    const pairOf = () => {
      const { plans } = randomSplit(role, false);
      const pair = roundPair(role, plans);
      return pair && { walk: pair.walk, mine: plans.r1[role].end, theirs: plans.r1[pair.who].end, who: pair.who };
    };
    // One code each: no pair, a pair you stay in, a pair you walk to.
    eachOf(everyPattern(3, pairOf), () => {
      const pair = pairOf();
      if (!pair) return;
      seen.add(pair.walk);
      assert.notEqual(pair.mine, pair.theirs, `${role} and ${pair.who} take one end each`);
    });
    assert.deepEqual([...seen].sort(), [false, true], `${role} sometimes stays and sometimes walks`);
  }
});
