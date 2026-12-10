// M11S drills of mechanics/ecliptic/: Ecliptic Stampede, its fireballs and Heartbreak Kick.
import { assert, describe, test } from "vitest";
import { MELEE_R, TOWER_R } from "../../../../../src/data/fights/m11s/attacks";
import { DRILLS, drillById } from "../../../../../src/data/fights/m11s/drills";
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
} from "../../../../../src/data/fights/m11s/mechanics/ecliptic";
import { CENTER, dist, inZone } from "../../../../../src/lib/geometry";
import { drillFor } from "../../../../../src/lib/practice";
import { withSeed } from "../../../../../src/lib/random";
import type { Point, Role, Scene } from "../../../../../src/types";
import { everyPattern } from "../../../../codes";
import { drawnMatchesRule, zoneOf } from "../../../../zones";

// Ecliptic Stampede with no puddles (Hector's Fixed Stampede mini-guide): your tether ends in the
// corner opposite your portal, then clockwise, and the fireball follows that corner.
test("Ecliptic with no puddles: the tether goes opposite the portal, then clockwise", () => {
  const PORTAL = { sw: "north", nw: "east", ne: "south", se: "west" } as const;
  for (const corner of ECL_CORNERS)
    for (const role of ["H1", "H2"] as const) {
      const sc = withSeed("ECL1", () => eclipticFreeScene(role, corner, "nw-se"));
      const tether = sc.steps[3];
      assert.include(tether.question, `the ${PORTAL[corner]} portal`, `${role} ${corner}: the portal`);
      assert.equal(tether.answer[0], `The ${corner.toUpperCase()} corner.`);
      assert.ok(tether.stand && inZone(tether.stand, tether.zone ?? { c: [0, 0], r: 0 }), `${corner}: the corner spot is correct`);
      const east = corner === "ne" || corner === "se";
      assert.ok(
        eclTwoWayScene(corner, "nw-se", eclPlanFor(role, corner, "nw-se")).steps[0].answer[0].startsWith(
          east ? "The east Line Stack" : "The west Line Stack",
        ),
      );
      assert.ok(eclFourWayScene(corner, "nw-se", eclPlanFor(role, corner, "nw-se")).steps[0].answer[0].startsWith(corner.toUpperCase()));
    }
});

// Ecliptic Stampede's start (wtfdig, Hector's guide): each marked player takes the safe corner on
// their side; with both on one side, the one closer to the proximity AoE crosses.
test("Ecliptic: a healer marked with a ranged goes south; with both healers, the one by the proximity AoE goes north", () => {
  const WALL = {
    "nw-se": { H1: { H2: "south", R1: "south", R2: "south" }, H2: { H1: "north", R1: "south", R2: "south" } },
    "ne-sw": { H1: { H2: "north", R1: "south", R2: "south" }, H2: { H1: "south", R1: "south", R2: "south" } },
  } as const;
  for (const role of ["H1", "H2"] as const) {
    const starts = eclStarts(role);
    assert.equal(starts.length, 12);
    assert.equal(starts.filter((e) => eclWallOf(role, e) === "none").length, 6, `${role}: marked in half the starts`);
    for (const e of starts)
      if (e.partner) {
        const want: unknown = Reflect.get(WALL[e.meteors][role], e.partner);
        assert.equal(eclWallOf(role, e), want, `${role} with ${e.partner}, proximity AoEs ${e.meteors}`);
      }
  }
});

test("Ecliptic: the puddles start at the safe corner's end of the wall and walk away from it", () => {
  for (const [meteors, partner, role, line, west] of [
    ["nw-se", "H1", "H2", "The north wall, in line with B.", true],
    ["nw-se", "R1", "H1", "The south wall, in line with D.", false],
    ["ne-sw", "H2", "H1", "The north wall, in line with D.", false],
    ["ne-sw", "R2", "H2", "The south wall, in line with B.", true],
  ] as const) {
    const sc = eclipticScene(role, { meteors, partner });
    const first = sc.steps[1];
    assert.equal(first.answer[0], line, `${role} with ${partner}, ${meteors}`);
    assert.include(first.question, meteors === "nw-se" ? "NW and SE" : "NE and SW");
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
  // One code for each pair of players marked with H2 (the question names them).
  for (const code of everyPattern(3, () => eclipticFreeScene("H2", "ne", "nw-se").steps[1].question)) {
    const h1 = withSeed(code, () => eclipticFreeScene("H1", "ne", "nw-se"));
    assert.equal(h1.steps[2].answer[1], "H1 always takes the first two-player tower clockwise from A.", `code ${code}`);
    const h2 = withSeed(code, () => eclipticFreeScene("H2", "ne", "nw-se"));
    const h1Marked = h2.steps[1].question.includes("H1");
    assert.equal(h2.steps[2].answer[1].includes("you go clockwise"), h1Marked, h2.steps[1].question);
  }
});

test("Two-way Fireball: only the melee stand on the hitbox; a marked player is just outside it, a tethered one farther out", () => {
  const out = (x: number, east: boolean): [number, number] => [east ? 50 + x : 50 - x, 50];
  for (const [place, east] of [
    ["north", false],
    ["south", true],
  ] as const) {
    const z = zoneOf(eclTwoWayScene(place, "nw-se", eclPlanFor("H1", place, "nw-se")).steps[0].zone);
    assert.notOk(inZone(out(11.5, east), z), `${place}: on the hitbox is the melee's spot`);
    assert.ok(inZone(out(16, east), z), `${place}: just outside the hitbox`);
    assert.notOk(inZone(out(26, east), z), `${place}: too far, behind the tethered players`);
  }
  for (const [corner, east] of [
    ["nw", false],
    ["se", true],
  ] as const) {
    const z = zoneOf(eclTwoWayScene(corner, "nw-se", eclPlanFor("H1", corner, "nw-se")).steps[0].zone);
    assert.notOk(inZone(out(16, east), z), `${corner}: the marked player's spot is in front of you`);
    assert.ok(inZone(out(20, east), z), `${corner}: behind the players by the boss`);
  }
});

test("Heartbreak Kick: out of the tower is one ring with the tower as its hole", () => {
  const z = zoneOf(drillById("m-hb").build("H1", null).steps[0].zone);
  if (!("fn" in z)) throw new Error("a rule zone");
  assert.equal(z.show.length, 1, "one shape");
  const ring = z.show[0];
  assert.ok("poly" in ring && ring.hole, "the tower is a hole, so no line joins the two edges");
  drawnMatchesRule(z);
});

/* Heartbreak Kick's three sets (the owner, 2026-12-10): the MT soaks the 5 hits alone, the OT the
   6, the party the 7. Out of the tower, the other tank and the melee stand in max melee, the
   healers and ranged anywhere. */
describe("Heartbreak Kick: the MT, then the OT, then the party", () => {
  const IN: Point = [50, 51],
    MAX_MELEE: Point = [50, 50 + (TOWER_R + MELEE_R) / 2],
    FAR: Point = [50, 92];
  /** Which of IN, MAX_MELEE and FAR is correct in each set. */
  const SOAKER = [true, false, false],
    MELEE_OUT = [false, true, false],
    ANYWHERE_OUT = [false, true, true],
    PARTY = [true, false, false];
  const EXPECTED: Array<[Role, boolean[][]]> = [
    ["MT", [SOAKER, MELEE_OUT, PARTY]],
    ["OT", [MELEE_OUT, SOAKER, PARTY]],
    ["H1", [ANYWHERE_OUT, ANYWHERE_OUT, PARTY]],
    ["M1", [MELEE_OUT, MELEE_OUT, PARTY]],
    ["R2", [ANYWHERE_OUT, ANYWHERE_OUT, PARTY]],
  ];
  const sceneOf = (role: Role) => drillById("m-hb").build(role, null);

  test.each(EXPECTED)("%s: each set's correct zone", (role, sets) => {
    const steps = sceneOf(role).steps;
    assert.deepEqual(
      steps.map((st) => st.question),
      [5, 6, 7].map((n) => `Heartbreak Kick: ${n} hits. Where do you stand?`),
    );
    sets.forEach((want, i) => {
      const z = zoneOf(steps[i].zone);
      assert.deepEqual(
        [IN, MAX_MELEE, FAR].map((p) => inZone(p, z)),
        want,
        `${role}, set ${i + 1}: in the tower, in max melee, far out`,
      );
    });
  });

  test.each(EXPECTED.map(([role]) => role))("%s: the others stand where the strat puts them", (role) => {
    const steps = sceneOf(role).steps;
    for (const [i, soaker] of (["MT", "OT"] as const).entries()) {
      const party = steps[i].party ?? {};
      for (const [x, spot] of Object.entries(party)) {
        if (spot === "you") throw new Error(`${x} stands with you in set ${i + 1}`);
        const d = dist(spot, CENTER);
        if (x === soaker) assert.isAtMost(d, TOWER_R, `set ${i + 1}: the ${soaker} soaks the tower`);
        else assert.isAbove(d, TOWER_R, `set ${i + 1}: ${x} stays out of the tower`);
        if (x === "MT" || x === "OT" || x === "M1" || x === "M2") assert.isAtMost(d, MELEE_R, `set ${i + 1}: ${x} in max melee`);
      }
      assert.equal(soaker === role, !(soaker in party), `set ${i + 1}: you are the ${soaker}, or the ${soaker} is drawn`);
    }
    // The last set: the whole party soaks it with you.
    const last = steps[2].party ?? {};
    assert.lengthOf(Object.keys(last), 7);
    assert.ok(Object.values(last).every((spot) => spot === "you"));
  });

  test("the answer's first line is the move, and the soaker's set is named", () => {
    assert.equal(sceneOf("MT").steps[0].answer[0], "In the tower, alone, with an invuln.");
    assert.equal(sceneOf("OT").steps[0].answer[0], "In max melee, out of the tower.");
    assert.equal(sceneOf("OT").steps[1].answer[0], "In the tower, alone, with an invuln.");
    assert.include(sceneOf("H1").steps[1].answer, "Heal the OT.");
    for (const role of ["MT", "H1", "M1", "R1"] as const) assert.equal(sceneOf(role).steps[2].answer[0], "In the tower, with the party.");
  });
});

test("only the healers and ranged play Ecliptic Stampede's puddles", () => {
  const puddles = drillById("m-ecl-start");
  assert.deepEqual(
    (["MT", "H1", "M1", "M2", "R1"] as const).filter((role) => drillFor(puddles, role)),
    ["H1", "R1"],
  );
  for (const d of DRILLS.filter((x) => !x.jobTypes)) assert.isTrue(drillFor(d, "M1"), d.id);
});
