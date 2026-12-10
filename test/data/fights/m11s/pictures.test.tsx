// M11S's own Learn picture cases: what its towers and cones show. test/data/fights/pictures.test.tsx
// checks every picture of every fight.
import { assert, test } from "vitest";
import { FIRE_AND_FURY } from "../../../../src/data/fights/m11s/mechanics/void";
import { LEARN_PICTURES } from "../../../../src/data/fights/m11s/pictures";
import { partyOf, READY_ROLES } from "../../../../src/lib/party";

test("Ecliptic towers show their soakers: a T on a tank tower, 2 dots on a two-player tower", () => {
  for (const role of READY_ROLES) {
    const towers = LEARN_PICTURES["k-ecl-prio"]?.(role).overlays.filter((o) => o.t === "tower") ?? [];
    assert.deepEqual(
      towers.map((t) => [t.soak, t.tank ?? false]),
      [
        [1, true],
        [1, true],
        [2, false],
        [2, false],
      ],
      role,
    );
    // A melee's tether card shows where it waits, with no tower.
    // A tank's cards show its tank tower, which takes one player.
    for (const id of partyOf(role).jobType === "Melee" ? ["k-ecl-center"] : ["k-ecl-center", "k-ecl-tether"]) {
      const tower = LEARN_PICTURES[id]?.(role).overlays.find((o) => o.t === "tower");
      assert.equal(tower?.t === "tower" ? tower.soak : undefined, partyOf(role).jobType === "Tank" ? 1 : 2, `${id} ${role}`);
    }
  }
});

test("the Heartbreak Kick tower shows 8 dots: the party can soak it", () => {
  const tower = LEARN_PICTURES["k-hb"]?.("H1").overlays.find((o) => o.t === "tower");
  assert.equal(tower?.t === "tower" ? tower.soak : undefined, 8);
});

test("the Heartbreak Kick tower is under the boss, in the middle (BossMod)", () => {
  const pic = LEARN_PICTURES["k-hb"]?.("H1");
  const tower = pic?.overlays.find((o) => o.t === "tower");
  assert.deepEqual(tower?.t === "tower" ? [tower.x, tower.y] : undefined, [50, 50]);
  assert.deepEqual(pic?.boss ? [pic.boss.x, pic.boss.y] : undefined, [50, 50]);
});

test("Orbital Omen: the incorrect previews (behind, in front, far away) draw the real Fire and Fury cones", () => {
  for (const role of READY_ROLES) {
    const options = LEARN_PICTURES["k-orbital"]?.(role).options;
    for (const k of [1, 2, 3]) {
      const cones = options?.[k]?.pieces.filter((o) => o.t !== "mark");
      assert.deepEqual(cones, FIRE_AND_FURY, `answer ${k + 1} ${role}`);
    }
  }
});
