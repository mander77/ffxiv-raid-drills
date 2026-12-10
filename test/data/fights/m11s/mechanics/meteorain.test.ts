// M11S drills of mechanics/meteorain/: Meteorain.
import { assert, test } from "vitest";
import { HITBOX, LINE_STACK_HALF, MELEE_R, ROCK_GAP } from "../../../../../src/data/fights/m11s/attacks";
import { drillById } from "../../../../../src/data/fights/m11s/drills";
import { METEOR_ROCKS } from "../../../../../src/data/fights/m11s/mechanics/meteorain";
import { dist, inZone } from "../../../../../src/lib/geometry";
import type { Overlay, Point, Role, Zone } from "../../../../../src/types";
import { zoneOf } from "../../../../zones";

test("Meteorain: both healers go under the boss for the markers first", () => {
  const drill = drillById("m-meteor-2");
  for (const role of ["H1", "H2"] as const) {
    const z = zoneOf(drill.build(role, null).steps[0].zone);
    assert.ok(inZone([50, 50], z), `${role}: under the boss`);
    assert.notOk(inZone(METEOR_ROCKS.nw, z), `${role}: max melee is too far out`);
  }
});

test("Meteorain: your meteor marker comes once you are under the boss, and the other healer has one too", () => {
  const drill = drillById("m-meteor-2");
  for (const role of ["H1", "H2"] as const) {
    const sc = drill.build(role, null);
    assert.deepInclude(sc.headMark, { you: true, stepIndex: 1, follow: true, marker: "meteor" });
    assert.equal(sc.headMark?.on.label, role);
    assert.deepEqual(sc.headMark?.also, [role === "H1" ? "H2" : "H1"], `${role}: the other healer has one too`);
  }
});

test("Meteorain: the second Line Stack shows only once you dropped your meteor", () => {
  const drill = drillById("m-meteor-2");
  const isLineStack = (o: Overlay): boolean => o.t === "band" && Boolean(o.stack);
  for (const role of ["H1", "H2"] as const) {
    const drop = drill.build(role, null).steps[1];
    // Drawn while the question shows, it would give away where the Line Stacks go.
    assert.notOk(drop.cue?.some(isLineStack), `${role}: not while you choose your drop`);
    assert.ok(drop.reveal?.some(isLineStack), `${role}: after the drop`);
  }
});

test("Meteorain: the melee and the ranged carry their meteor markers until their meteors land", () => {
  for (const [id, who] of [
    ["m-meteor-1", ["M1", "M2"]],
    ["m-meteor-3", ["R1", "R2"]],
  ] as const) {
    const drill = drillById(id);
    const head = drill.build("H1", null).headMark;
    assert.deepInclude(head, { you: false, marker: "meteor" }, `${id}: until the first step is answered`);
    assert.isUndefined(head?.stepIndex, `${id}: from the start`);
    assert.sameMembers([head?.on.label, ...(head?.also ?? [])], [...who], `${id}: on ${who.join(" and ")}`);
  }
});

test("Meteorain: H1 drops NW in max melee, H2 farther out on the SW line", () => {
  const drill = drillById("m-meteor-2");
  const h1 = zoneOf(drill.build("H1", null).steps[1].zone),
    h2 = zoneOf(drill.build("H2", null).steps[1].zone);
  assert.ok(inZone(METEOR_ROCKS.nw, h1));
  assert.notOk(inZone([44, 44], h1), "under the boss");
  assert.notOk(inZone([30, 30], h1), "past max melee");
  assert.ok(inZone([26, 74], h2));
  assert.notOk(inZone(METEOR_ROCKS.sw, h2), "on top of the first SW rock");
});

test("Meteorain: no healer's drop spot is too close to a rock already down", () => {
  const drill = drillById("m-meteor-2");
  for (const role of ["H1", "H2"] as const) {
    const z = zoneOf(drill.build(role, null).steps[1].zone);
    // Every accepted spot on a fine grid over the arena.
    for (let x = 0; x <= 100; x += 0.5)
      for (let y = 0; y <= 100; y += 0.5) {
        if (!inZone([x, y], z)) continue;
        for (const rock of [METEOR_ROCKS.ne, METEOR_ROCKS.sw])
          assert.ok(Math.hypot(x - rock[0], y - rock[1]) >= ROCK_GAP, `${role}: ${x},${y} is too close to ${rock}`);
      }
  }
});

test("Meteorain: the first Line Stack spot is outside the boss's hitbox, inside the line", () => {
  const drill = drillById("m-meteor-1");
  const z = zoneOf(drill.build("H1", null).steps[0].zone);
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
    const drill = drillById(id);
    const z = zoneOf(drill.build("H1", null).steps[0].zone);
    if (!("c" in z)) throw new Error("expected a circle");
    assert.ok(Math.hypot(z.c[0] - 50, z.c[1] - 50) - z.r > Math.hypot(rock[0] - 50, rock[1] - 50), `${id}: behind the rock`);
  }
});

test("Meteorain: every correct melee drop is 6 yalms from every correct healer drop, so no two rocks explode", () => {
  // The drop is the second step of each set's drill: the melee's in the first, the healers' in the second.
  const dropZone = (id: string, role: Role): Zone => zoneOf(drillById(id).build(role, null).steps[1].zone);
  const points = (z: Zone): Point[] => {
    const out: Point[] = [];
    for (let x = 0; x <= 100; x += 0.5) for (let y = 0; y <= 100; y += 0.5) if (inZone([x, y], z)) out.push([x, y]);
    return out;
  };
  const melee = [...points(dropZone("m-meteor-1", "M1")), ...points(dropZone("m-meteor-1", "M2"))];
  const healers = [...points(dropZone("m-meteor-2", "H1")), ...points(dropZone("m-meteor-2", "H2"))];
  for (const a of melee) for (const b of healers) assert.isAtLeast(dist(a, b), ROCK_GAP, `(${a}) and (${b})`);
});
