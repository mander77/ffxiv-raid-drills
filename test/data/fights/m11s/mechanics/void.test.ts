// M11S drills of mechanics/void/: Void Stardust and Orbital Omen.
import { assert, test } from "vitest";
import { ATTACK, SPREAD_R, spreadHit } from "../../../../../src/data/fights/m11s/attacks";
import { drillById } from "../../../../../src/data/fights/m11s/drills";
import { buildOrbital, cometSpread, nextPuddle, voidAgain, voidIntoWeapons } from "../../../../../src/data/fights/m11s/mechanics/void";
import { buildAssault2 } from "../../../../../src/data/fights/m11s/mechanics/weapons";
import { bossmod } from "../../../../../src/data/fights/m11s/sources";
import { angOf, dist, inZone, zoneCenter } from "../../../../../src/lib/geometry";
import { READY_ROLES } from "../../../../../src/lib/party";
import { stepZone } from "../../../../../src/lib/scoring";
import type { Boss, Point, Scene, StepResult } from "../../../../../src/types";
import { eachOf } from "../../../../codes";
import { ASSAULT_CODES, ORBITAL_CODES, VOID_CODES } from "../../../../m11sCodes";
import { drawnMatchesRule, zoneOf } from "../../../../zones";

test("Void Stardust: the next puddle goes just outside the last one, clockwise", () => {
  const z = nextPuddle([{ spot: [50, 33], correct: true, zone: { c: [50, 33], r: 9 }, drop: [50, 33] }]);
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
const asDrops = (ps: Point[]): StepResult[] => ps.map((d) => ({ spot: d, correct: true, zone: { c: d, r: 5 }, drop: d }));
const PUDDLES: Point[] = [1, 2].reduce((ps: Point[]) => [...ps, zoneCenter(nextPuddle(asDrops(ps)))], [[50, 33]]);
const VOID_RESULTS: StepResult[] = [{ spot: [0, 0], correct: true, zone: { c: [0, 0], r: 1 }, drop: null }, ...asDrops(PUDDLES)];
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

test("Void Stardust into the second weapons: every correct spot is inside its zone", () => {
  const drill = drillById("m-void");
  eachOf(VOID_CODES, () => {
    for (const role of READY_ROLES)
      for (const v of ["stack", "spread"]) {
        const sc = drill.build(role, v);
        assert.equal(sc.steps.length, 8, "pick, three puddles, stack or spread, then all three weapons");
        assert.deepEqual(
          sc.steps.slice(6).map((st) => st.question),
          ["Second weapon: click where you go.", "Third weapon: click where you go."],
        );
        const pick = sc.steps[0].zone,
          z = stepZone(sc.steps[4], VOID_RESULTS);
        if (!pick || !z) throw new Error("missing zone");
        assert.ok(inZone(zoneCenter(z), z), `${v}: the shown spot is correct`);
        // The pick answer starts "The axe, ..." when the axe goes first.
        if (v === "stack" && "c" in pick && "fn" in z && !sc.steps[0].answer[0].startsWith("The axe")) {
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
      assert.ok(inZone(path[k], zoneOf(st.zone)), `step ${k + 1}`);
    });
    assert.notOk(inZone(path[0], zoneOf(O.steps[1].zone)), "staying put gets hit by the #2 lines");
  });
});

test("Orbital Omen: the sets other than #2 come in any order, as in Hector's video (east #1 an outer row)", () => {
  const firstRows = new Set<number>();
  eachOf(ORBITAL_CODES, () => {
    for (const o of buildOrbital().overlays) if (o.t === "portal" && !o.vert && o.n === 1) firstRows.add(Math.floor(o.y / 25));
  });
  assert.sameMembers([...firstRows], [0, 1, 2, 3]);
});

test("Void Stardust into the weapons: the puddles are gone when the weapons start", () => {
  const drill = drillById("m-void");
  for (const role of READY_ROLES)
    for (const v of ["stack", "spread"]) {
      const steps = drill.build(role, v).steps,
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
  const drill = drillById("m-void");
  for (const role of READY_ROLES)
    for (const v of ["stack", "spread"]) {
      const sc = drill.build(role, v);
      const results: StepResult[] = [VOID_RESULTS[0]];
      for (const st of sc.steps.slice(1, v === "stack" ? 5 : 4)) {
        const z = st.zone ?? st.zoneFrom?.(results);
        if (!z) throw new Error("missing zone");
        const p = zoneCenter(z);
        assert.ok(inZone(p, z), `${st.question}: the shown spot`);
        assert.isAtMost(dist(p, [50, 50]), 21.25, `${st.question}: in max melee range`);
        for (const far of [
          [50, 5],
          [95, 50],
          [50, 95],
          [5, 50],
        ] as Point[])
          assert.notOk(inZone(far, z), `${st.question}: not at the edge`);
        results.push({ spot: p, correct: true, zone: z, drop: p });
      }
    }
  drawnMatchesRule(zoneOf(drill.build("H1", "stack").steps[1].zone));
});

test("Second Void Stardust: the puddles and the stack go around the boss on the third weapon, in max melee", () => {
  // The boss on a weapon near the north wall, facing south, so his butt is north of him.
  const boss = { x: 50, y: 21, f: 180 };
  const sc = voidAgain("H1", false, boss);
  const results: StepResult[] = [];
  for (const st of sc.steps) {
    const z = st.zone ?? st.zoneFrom?.(results);
    if (!z) throw new Error("missing zone");
    const p = zoneCenter(z);
    assert.ok(inZone(p, z), `${st.question}: the shown spot`);
    assert.isAtMost(dist(p, [boss.x, boss.y]), 21.25, `${st.question}: in max melee range`);
    results.push({ spot: p, correct: true, zone: z, drop: st.drop ? p : null });
  }
  drawnMatchesRule(zoneOf(sc.steps[0].zone));
});

test("Void Stardust, Comet: you see a spread circle on you and on each tank and melee spot", () => {
  const st = voidAgain("H1", true, { x: 50, y: 50, f: 0 }).steps[3];
  const shown = [...(st.revealOnSpot?.([20, 50]) ?? []), ...(st.reveal ?? [])];
  assert.equal(shown.length, 5, "yours where you stand, and the four on their spots");
  assert.deepEqual(st.revealOnSpot?.([20, 50]), [spreadHit([20, 50])], "your circle is where you stand");
  assert.equal(st.hits?.length, 4, "only the other players' circles must miss you");
  const spread = ATTACK.circle([0, 0], bossmod("CometSpread").range);
  for (const o of shown) assert.equal(o.t === "aoe" ? o.r : null, spread.t === "aoe" ? spread.r : undefined, "each is a Comet spread");
});

test("Void Stardust ending in a stack: a healer has the marker from the stack step", () => {
  const A = buildAssault2("H1");
  const first = voidIntoWeapons("H1", false, A, "H2").headMark;
  assert.deepInclude(first, { you: false, stepIndex: 4, follow: true });
  assert.equal(first?.on.label, "H2");
  const second = voidAgain("H1", false, A.states[3], "H1").headMark;
  assert.deepInclude(second, { you: true, stepIndex: 3 });
  assert.deepInclude(
    voidIntoWeapons("H1", true, A, "H2").headMark,
    { you: true, stepIndex: 4, marker: "spread", all: true },
    "a spread puts a spread marker on every player",
  );
});

test("Void Stardust into the second weapons: at the first weapon step the boss faces it", () => {
  const A = buildAssault2("H1"),
    sc = voidIntoWeapons("H1", true, A);
  assert.isNull(sc.bossByStep?.(4).f ?? null, "no facing during the puddles and the spread");
  assert.deepInclude(sc.bossByStep?.(5), { x: 50, y: 50, f: A.W[0].a });
});

/** Where every player stands for Comet in a scene: the party's spots, and your shown spot. */
function cometSpots(sc: Scene, stepIndex: number): Point[] {
  const st = sc.steps[stepIndex],
    z = st.zone ?? st.zoneFrom?.(VOID_RESULTS);
  if (!z) throw new Error("missing zone");
  const party = Object.values(st.party ?? {}).flatMap((p) => (Array.isArray(p) ? [p as Point] : []));
  return [zoneCenter(z), ...party];
}
/** Fails when two players stand closer than a spread (6 yalms), so one is hit by the other's. */
function assertSpreadApart(spots: Point[], what: string): void {
  assert.equal(spots.length, 8, `${what}: every player has a spot`);
  for (let i = 0; i < spots.length; i++)
    for (let j = i + 1; j < spots.length; j++)
      assert.isAtLeast(dist(spots[i], spots[j]), SPREAD_R - 1e-9, `${what}: ${spots[i]} and ${spots[j]} are a spread apart`);
}
test("Comet: no two players stand inside each other's spread, in every pattern of both Void Stardusts", () => {
  // The first Void Stardust: the boss in the middle, as if facing north.
  for (const role of READY_ROLES) assertSpreadApart(cometSpots(voidIntoWeapons(role, true, buildAssault2(role)), 4), `first, ${role}`);
  // The second: the boss on the third weapon of the second set, in every pattern of that set.
  const bosses = new Map<string, Boss>();
  eachOf(ASSAULT_CODES, () => {
    const A = buildAssault2("H1"),
      b = A.states[A.states.length - 1];
    bosses.set(JSON.stringify(b), b);
  });
  for (const b of bosses.values())
    for (const role of READY_ROLES)
      assertSpreadApart(cometSpots(voidAgain(role, true, b), 3), `second, ${role}, boss ${JSON.stringify(b)}`);
});
